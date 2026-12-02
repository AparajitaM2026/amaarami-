import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  authzFailure,
  conflict,
  normalizeRoleInput,
  requirePermission,
} from "../../shared/authz.ts";

/**
 * role_create — a new staff role with its grants.
 *
 * Contract: POST /api/v1/admin/roles → StaffRole + permissions
 * Permission: staff_roles.create
 */

// ===== LOGIC (portable) =====
export function assertNameFree(name, existingRoles) {
  const taken = existingRoles.some(
    (role) => String(role.name).toLowerCase() === name.toLowerCase(),
  );
  if (taken) throw conflict(`A role called "${name}" already exists.`);
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  const roles = base44.asServiceRole.entities.StaffRole;
  const assignments = base44.asServiceRole.entities.StaffRoleAssignment;
  const permissions = base44.asServiceRole.entities.RolePermission;
  const auditLog = base44.asServiceRole.entities.AuditLog;
  return {
    async listRoles() {
      return roles.filter({}, "name", 200);
    },
    async createRole(data) {
      return roles.create(data);
    },
    async createPermissions(rows) {
      if (!rows.length) return [];
      return permissions.bulkCreate(rows);
    },
    async listAssignments(userId) {
      return assignments.filter({ user_id: userId }, "-created_date", 200);
    },
    async listPermissionsByRoleIds(roleIds) {
      if (!roleIds.length) return [];
      return permissions.filter({ staff_role_id: { $in: roleIds } }, "-created_date", 500);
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
    const repo = createRepository(base44);

    // AUTHZ v1
    await requirePermission(repo, user, "staff_roles", "create");

    const body = await req.json().catch(() => ({}));
    const input = normalizeRoleInput(body);
    assertNameFree(input.name, await repo.listRoles());

    const role = await repo.createRole({
      name: input.name,
      description: input.description,
      is_system: false,
    });

    await repo.createPermissions(
      input.permissions.map((row) => ({
        staff_role_id: role.id,
        module: row.module,
        action: row.action,
      })),
    );

    const after = { ...role, permissions: input.permissions };

    await repo.createAudit({
      actor_user_id: user.id,
      actor_role: user.role,
      action: "role.create",
      entity_type: "StaffRole",
      entity_id: role.id,
      before: null,
      after,
      ip: (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim(),
      occurred_at: new Date().toISOString(),
    });

    return Response.json({ ok: true, data: after });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return Response.json(
      {
        ok: false,
        error: { code: "server", message: error?.message ?? "Could not create the role." },
      },
      { status: 500 },
    );
  }
});