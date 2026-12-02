import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  AuthzError,
  SUPER_ADMIN_ROLE,
  SYSTEM_ROLES,
  authzFailure,
  grantsForDefinition,
  isOwner,
} from "../../shared/authz.ts";

/**
 * authz_bootstrap — create the six system roles, their grants and the owner's
 * Super Admin assignment. Idempotent: it only ever fills gaps.
 *
 * Contract: POST /api/v1/admin/authz/bootstrap → { created: { roles, grants, assignments } }
 * Permission: Base44 admin role (the app owner) only.
 */

// ===== LOGIC (portable) =====
/** Grants a role still needs, given the rows it already has. */
export function missingGrants(definition, existing) {
  const held = new Set(existing.map((row) => `${row.module}:${row.action}`));
  return grantsForDefinition(definition).filter(
    (row) => !held.has(`${row.module}:${row.action}`),
  );
}

export function bootstrapPlan(rolesByName, permissionsByRoleId, assignments, ownerId) {
  const plan = { roles: [], grants: [], assignments: [] };
  for (const definition of SYSTEM_ROLES) {
    const role = rolesByName[definition.name] ?? null;
    if (!role) {
      plan.roles.push(definition);
      plan.grants.push({ name: definition.name, rows: grantsForDefinition(definition) });
      continue;
    }
    const missing = missingGrants(definition, permissionsByRoleId[role.id] ?? []);
    if (missing.length) plan.grants.push({ name: definition.name, rows: missing });
  }
  const superRole = rolesByName[SUPER_ADMIN_ROLE] ?? null;
  const hasSuper =
    superRole && assignments.some((row) => row.staff_role_id === superRole.id);
  if (!hasSuper) plan.assignments.push({ role_name: SUPER_ADMIN_ROLE, user_id: ownerId });
  return plan;
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  const roles = base44.asServiceRole.entities.StaffRole;
  const permissions = base44.asServiceRole.entities.RolePermission;
  const assignments = base44.asServiceRole.entities.StaffRoleAssignment;
  const auditLog = base44.asServiceRole.entities.AuditLog;
  return {
    async listRoles() {
      return roles.filter({}, "name", 200);
    },
    async listPermissionsByRoleId(roleId) {
      return permissions.filter({ staff_role_id: roleId }, "-created_date", 500);
    },
    async listAssignments(userId) {
      return assignments.filter({ user_id: userId }, "-created_date", 200);
    },
    async createRole(data) {
      return roles.create(data);
    },
    async createPermission(data) {
      return permissions.create(data);
    },
    async createAssignment(data) {
      return assignments.create(data);
    },
    async createAudit(entry) {
      return auditLog.create(entry);
    },
  };
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) throw new AuthzError("unauthenticated", "Sign in to continue.", 401);
    if (!isOwner(user)) {
      throw new AuthzError("forbidden", "Only the app owner can set up roles.", 403);
    }

    const repo = createRepository(base44);
    const existingRoles = await repo.listRoles();
    const rolesByName = {};
    for (const role of existingRoles) rolesByName[role.name] = role;

    const permissionsByRoleId = {};
    for (const role of existingRoles) {
      permissionsByRoleId[role.id] = await repo.listPermissionsByRoleId(role.id);
    }
    const myAssignments = await repo.listAssignments(user.id);

    const plan = bootstrapPlan(rolesByName, permissionsByRoleId, myAssignments, user.id);
    const created = { roles: 0, grants: 0, assignments: 0 };

    for (const definition of plan.roles) {
      rolesByName[definition.name] = await repo.createRole({
        name: definition.name,
        description: definition.description,
        is_system: true,
      });
      created.roles += 1;
    }

    for (const block of plan.grants) {
      const role = rolesByName[block.name];
      if (!role) continue;
      for (const row of block.rows) {
        await repo.createPermission({
          staff_role_id: role.id,
          module: row.module,
          action: row.action,
        });
        created.grants += 1;
      }
    }

    for (const assignment of plan.assignments) {
      const role = rolesByName[assignment.role_name];
      if (!role) continue;
      await repo.createAssignment({ user_id: assignment.user_id, staff_role_id: role.id });
      created.assignments += 1;
    }

    if (created.roles || created.grants || created.assignments) {
      await repo.createAudit({
        actor_user_id: user.id,
        actor_role: user.role,
        action: "authz.bootstrap",
        entity_type: "StaffRole",
        entity_id: "",
        before: null,
        after: created,
        ip: (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim(),
        occurred_at: new Date().toISOString(),
      });
    }

    return Response.json({ ok: true, data: { created } });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return Response.json(
      {
        ok: false,
        error: { code: "server", message: error?.message ?? "Could not set up the roles." },
      },
      { status: 500 },
    );
  }
});