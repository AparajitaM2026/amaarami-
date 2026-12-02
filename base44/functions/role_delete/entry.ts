import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { authzFailure, conflict, notFound, requirePermission } from "../../shared/authz.ts";

/**
 * role_delete — remove a custom role. System roles and roles that people still
 * hold are refused.
 *
 * Contract: DELETE /api/v1/admin/roles/{id} → { id }
 * Permission: staff_roles.delete
 */

// ===== LOGIC (portable) =====
export function assertDeletable(role, assignmentCount) {
  if (!role) throw notFound("That role no longer exists.");
  if (role.is_system) throw conflict("System roles cannot be deleted.");
  if (assignmentCount > 0) {
    throw conflict("Move the people on this role to another role first.");
  }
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
    async deleteRole(id) {
      return roles.delete(id);
    },
    async countAssignments(roleId) {
      const rows = await assignments.filter({ staff_role_id: roleId }, "-created_date", 500);
      return rows.length;
    },
    async listPermissions(roleId) {
      return permissions.filter({ staff_role_id: roleId }, "-created_date", 500);
    },
    async deletePermission(id) {
      return permissions.delete(id);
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
    await requirePermission(repo, user, "staff_roles", "delete");

    const url = new URL(req.url);
    const body = await req.json().catch(() => ({}));
    const id = String(body?.id ?? url.searchParams.get("id") ?? "");
    if (!id) throw notFound("A role id is required.");

    const role = await repo.getRole(id);
    const assignmentCount = role ? await repo.countAssignments(role.id) : 0;
    assertDeletable(role, assignmentCount);

    const permissions = await repo.listPermissions(role.id);
    for (const row of permissions) await repo.deletePermission(row.id);
    await repo.deleteRole(role.id);

    await repo.createAudit({
      actor_user_id: user.id,
      actor_role: user.role,
      action: "role.delete",
      entity_type: "StaffRole",
      entity_id: role.id,
      before: role,
      after: null,
      ip: (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim(),
      occurred_at: new Date().toISOString(),
    });

    return Response.json({ ok: true, data: { id: role.id } });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return Response.json(
      {
        ok: false,
        error: { code: "server", message: error?.message ?? "Could not delete the role." },
      },
      { status: 500 },
    );
  }
});