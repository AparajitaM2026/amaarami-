import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { authzFailure, notFound, requirePermission } from "../../shared/authz.ts";

/**
 * role_get — one staff role with its full grant set.
 *
 * Contract: GET /api/v1/admin/roles/{id} → { …role, permissions: [{ module, action }] }
 * Permission: staff_roles.view
 */

// ===== LOGIC (portable) =====
export function withPermissions(role, permissions) {
  return {
    ...role,
    permissions: permissions
      .map((row) => ({ module: row.module, action: row.action }))
      .sort((left, right) =>
        `${left.module}:${left.action}`.localeCompare(`${right.module}:${right.action}`),
      ),
    user_count: 0,
  };
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  const roles = base44.asServiceRole.entities.StaffRole;
  const assignments = base44.asServiceRole.entities.StaffRoleAssignment;
  const permissions = base44.asServiceRole.entities.RolePermission;
  return {
    async getRole(id) {
      return roles.get(id).catch(() => null);
    },
    async listPermissions(roleId) {
      return permissions.filter({ staff_role_id: roleId }, "-created_date", 500);
    },
    async countAssignments(roleId) {
      const rows = await assignments.filter({ staff_role_id: roleId }, "-created_date", 500);
      return rows.length;
    },
    async listAssignments(userId) {
      return assignments.filter({ user_id: userId }, "-created_date", 200);
    },
    async listPermissionsByRoleIds(roleIds) {
      if (!roleIds.length) return [];
      return permissions.filter({ staff_role_id: { $in: roleIds } }, "-created_date", 500);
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
    await requirePermission(repo, user, "staff_roles", "view");

    const url = new URL(req.url);
    const body = await req.json().catch(() => ({}));
    const id = String(body?.id ?? url.searchParams.get("id") ?? "");
    if (!id) throw notFound("A role id is required.");

    const role = await repo.getRole(id);
    if (!role) throw notFound("That role no longer exists.");

    const [permissions, userCount] = await Promise.all([
      repo.listPermissions(role.id),
      repo.countAssignments(role.id),
    ]);

    return Response.json({
      ok: true,
      data: { ...withPermissions(role, permissions), user_count: userCount },
    });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return Response.json(
      {
        ok: false,
        error: { code: "server", message: error?.message ?? "Could not load the role." },
      },
      { status: 500 },
    );
  }
});