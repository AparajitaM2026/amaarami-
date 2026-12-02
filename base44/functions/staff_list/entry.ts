import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { listResult } from "../../shared/list.ts";
import { authzFailure, isOwner, requirePermission, userStatus } from "../../shared/authz.ts";

/**
 * staff_list — everyone with staff access, their roles, status and last sign-in.
 *
 * Contract: GET /api/v1/admin/staff → ListResult<staff row>
 * Permission: staff_roles.view
 */

// ===== LOGIC (portable) =====
export function buildStaffRows(users, assignments, roles) {
  const rolesById = {};
  for (const role of roles) rolesById[role.id] = role;
  const rolesByUser = {};
  for (const row of assignments) {
    if (!rolesByUser[row.user_id]) rolesByUser[row.user_id] = [];
    const role = rolesById[row.staff_role_id];
    if (role) rolesByUser[row.user_id].push({ id: role.id, name: role.name });
  }
  return users.map((user) => ({
    user_id: user.id,
    full_name: user.full_name ?? "",
    email: user.email ?? "",
    status: userStatus(user),
    is_owner: isOwner(user),
    last_login_at: user.last_login_at ?? null,
    roles: rolesByUser[user.id] ?? [],
  }));
}

export function sortStaff(rows) {
  return [...rows].sort((left, right) =>
    String(left.full_name || left.email).localeCompare(String(right.full_name || right.email)),
  );
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  const users = base44.asServiceRole.entities.User;
  const roles = base44.asServiceRole.entities.StaffRole;
  const assignments = base44.asServiceRole.entities.StaffRoleAssignment;
  const permissions = base44.asServiceRole.entities.RolePermission;
  return {
    async listStaffUsers() {
      return users.filter({ user_type: "staff" }, "-created_date", 500);
    },
    async listOwnerUsers() {
      return users.filter({ role: "admin" }, "-created_date", 100);
    },
    async listRoles() {
      return roles.filter({}, "name", 200);
    },
    async listAllAssignments() {
      return assignments.filter({}, "-created_date", 1000);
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

    const [staffUsers, ownerUsers, roles, assignments] = await Promise.all([
      repo.listStaffUsers(),
      repo.listOwnerUsers(),
      repo.listRoles(),
      repo.listAllAssignments(),
    ]);

    const byId = new Map();
    for (const row of [...staffUsers, ...ownerUsers]) byId.set(row.id, row);

    return Response.json({
      ok: true,
      data: listResult(sortStaff(buildStaffRows([...byId.values()], assignments, roles))),
    });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return Response.json(
      {
        ok: false,
        error: { code: "server", message: error?.message ?? "Could not load the staff." },
      },
      { status: 500 },
    );
  }
});