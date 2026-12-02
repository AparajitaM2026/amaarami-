import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { listResult } from "../../shared/list.ts";
import { authzFailure, requirePermission } from "../../shared/authz.ts";

/**
 * roles_list — every staff role with how many people hold it.
 *
 * Contract: GET /api/v1/admin/roles → ListResult<StaffRole + user_count>
 * Permission: staff_roles.view
 */

// ===== LOGIC (portable) =====
export function withUserCounts(roles, assignments) {
  const counts = {};
  for (const row of assignments) {
    counts[row.staff_role_id] = (counts[row.staff_role_id] ?? 0) + 1;
  }
  return roles.map((role) => ({
    ...role,
    user_count: counts[role.id] ?? 0,
  }));
}

export function sortByName(rows) {
  return [...rows].sort((left, right) => String(left.name).localeCompare(String(right.name)));
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  const roles = base44.asServiceRole.entities.StaffRole;
  const assignments = base44.asServiceRole.entities.StaffRoleAssignment;
  const permissions = base44.asServiceRole.entities.RolePermission;
  return {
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

    const [roles, assignments] = await Promise.all([
      repo.listRoles(),
      repo.listAllAssignments(),
    ]);

    return Response.json({
      ok: true,
      data: listResult(sortByName(withUserCounts(roles, assignments))),
    });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return Response.json(
      {
        ok: false,
        error: { code: "server", message: error?.message ?? "Could not load the roles." },
      },
      { status: 500 },
    );
  }
});