import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  AuthzError,
  SUPER_ADMIN_ROLE,
  authzFailure,
  getEnvironment,
  isActiveStaff,
  isOwner,
  permissionsForUser,
  resolveViewAsRoleId,
  viewAsPermissions,
} from "../../shared/authz.ts";

/**
 * authz_getMyAccess — who the caller is and what they may do.
 *
 * Contract: GET /api/v1/me/access → { is_staff, roles, permissions }
 * Permission: any signed-in user.
 */

// ===== LOGIC (portable) =====
export function buildAccess(user, assignments, rolePermissions, roles) {
  return {
    is_staff: isActiveStaff(user),
    roles: isOwner(user) ? [SUPER_ADMIN_ROLE] : roles.map((role) => role.name),
    permissions: permissionsForUser(user, assignments, rolePermissions),
  };
}

/** Only a live staff member needs their assignments loaded. */
export function needsGrants(user) {
  return isActiveStaff(user) && !isOwner(user);
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  const assignments = base44.asServiceRole.entities.StaffRoleAssignment;
  const permissions = base44.asServiceRole.entities.RolePermission;
  const roles = base44.asServiceRole.entities.StaffRole;
  return {
    /** Required by resolveViewAsRoleId; a failed read reads as production. */
    getEnvironment: () => getEnvironment(base44),
    async listAssignments(userId) {
      return assignments.filter({ user_id: userId }, "-created_date", 200);
    },
    async listPermissionsByRoleIds(roleIds) {
      if (!roleIds.length) return [];
      return permissions.filter({ staff_role_id: { $in: roleIds } }, "-created_date", 500);
    },
    async listRolesByIds(roleIds) {
      if (!roleIds.length) return [];
      return roles.filter({ id: { $in: roleIds } }, "name", 100);
    },
  };
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) {
      throw new AuthzError("unauthenticated", "Sign in to continue.", 401);
    }

    const repo = createRepository(base44);
    // A Super Admin viewing as a role gets that role's access, exactly as its holder would.
    const viewedRoleId = await resolveViewAsRoleId(repo, user);
    if (viewedRoleId) {
      const viewedRoles = await repo.listRolesByIds([viewedRoleId]);
      const name = viewedRoles[0]?.name ?? user.view_as_role_name ?? "";
      return Response.json({
        ok: true,
        data: {
          is_staff: true,
          roles: [name],
          permissions: await viewAsPermissions(repo, viewedRoleId),
          view_as_role: name,
          view_as_role_id: viewedRoleId,
          is_super_admin: isOwner(user),
        },
      });
    }
    const assignments = needsGrants(user) ? await repo.listAssignments(user.id) : [];
    const roleIds = assignments.map((row) => row.staff_role_id).filter(Boolean);
    const [rolePermissions, roles] = await Promise.all([
      repo.listPermissionsByRoleIds(roleIds),
      repo.listRolesByIds(roleIds),
    ]);

    return Response.json({
      ok: true,
      data: {
        ...buildAccess(user, assignments, rolePermissions, roles),
        view_as_role: "",
        view_as_role_id: "",
        is_super_admin: isOwner(user),
      },
    });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return Response.json(
      {
        ok: false,
        error: { code: "server", message: error?.message ?? "Could not load your access." },
      },
      { status: 500 },
    );
  }
});