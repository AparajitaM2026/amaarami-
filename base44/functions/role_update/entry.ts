import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  SUPER_ADMIN_ROLE,
  authzFailure,
  conflict,
  notFound,
  normalizeRoleInput,
  requirePermission,
} from "../../shared/authz.ts";

/**
 * role_update — replace a role's name, description and full grant set.
 * The Super Admin role's grants and name are locked.
 *
 * Contract: PUT /api/v1/admin/roles/{id} → StaffRole + permissions
 * Permission: staff_roles.edit
 */

// ===== LOGIC (portable) =====
export function isSuperAdminRole(role) {
  return Boolean(role?.is_system) && role?.name === SUPER_ADMIN_ROLE;
}

export function sameGrantSet(left, right) {
  const key = (row) => `${row.module}:${row.action}`;
  const leftKeys = new Set(left.map(key));
  const rightKeys = new Set(right.map(key));
  if (leftKeys.size !== rightKeys.size) return false;
  for (const value of leftKeys) if (!rightKeys.has(value)) return false;
  return true;
}

export function assertSuperAdminUnchanged(role, input, currentPermissions) {
  if (!isSuperAdminRole(role)) return;
  if (input.name !== role.name) {
    throw conflict("The Super Admin role cannot be renamed.");
  }
  if (!sameGrantSet(input.permissions, currentPermissions)) {
    throw conflict("The Super Admin grants cannot be changed.");
  }
}

export function assertNameFree(name, roleId, existingRoles) {
  const taken = existingRoles.some(
    (role) => role.id !== roleId && String(role.name).toLowerCase() === name.toLowerCase(),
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
    async getRole(id) {
      return roles.get(id).catch(() => null);
    },
    async listRoles() {
      return roles.filter({}, "name", 200);
    },
    async updateRole(id, data) {
      return roles.update(id, data);
    },
    async listPermissions(roleId) {
      return permissions.filter({ staff_role_id: roleId }, "-created_date", 500);
    },
    async deletePermission(id) {
      return permissions.delete(id);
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
    await requirePermission(repo, user, "staff_roles", "edit");

    const url = new URL(req.url);
    const body = await req.json().catch(() => ({}));
    const id = String(body?.id ?? url.searchParams.get("id") ?? "");
    if (!id) throw notFound("A role id is required.");

    const role = await repo.getRole(id);
    if (!role) throw notFound("That role no longer exists.");

    const input = normalizeRoleInput(body);
    const currentPermissions = await repo.listPermissions(role.id);
    assertSuperAdminUnchanged(role, input, currentPermissions);
    assertNameFree(input.name, role.id, await repo.listRoles());

    const updated = await repo.updateRole(role.id, {
      name: input.name,
      description: input.description,
    });

    const keep = isSuperAdminRole(role) ? currentPermissions : null;
    if (!keep) {
      for (const row of currentPermissions) await repo.deletePermission(row.id);
      await repo.createPermissions(
        input.permissions.map((row) => ({
          staff_role_id: role.id,
          module: row.module,
          action: row.action,
        })),
      );
    }

    await repo.createAudit({
      actor_user_id: user.id,
      actor_role: user.role,
      action: "role.update",
      entity_type: "StaffRole",
      entity_id: role.id,
      before: { ...role, permissions: currentPermissions },
      after: { ...updated, permissions: input.permissions },
      ip: (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim(),
      occurred_at: new Date().toISOString(),
    });

    return Response.json({ ok: true, data: { ...updated, permissions: input.permissions } });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return Response.json(
      {
        ok: false,
        error: { code: "server", message: error?.message ?? "Could not save the role." },
      },
      { status: 500 },
    );
  }
});