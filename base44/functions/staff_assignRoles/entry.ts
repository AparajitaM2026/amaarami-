import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  SUPER_ADMIN_ROLE,
  authzFailure,
  notFound,
  requirePermission,
  validation,
} from "../../shared/authz.ts";
import {
  assertNotSelf,
  assertSuperAdminRemains,
  createStaffRepository,
} from "../../shared/staff.ts";

/**
 * staff_assignRoles — replace one person's roles and make them staff.
 *
 * Contract: PUT /api/v1/admin/staff/{user_id}/roles → { user_id, roles, status }
 * Permission: staff_roles.edit
 */

// ===== LOGIC (portable) =====
export function normalizeRoleIds(input, roles) {
  const wanted = Array.isArray(input) ? [...new Set(input.map(String).filter(Boolean))] : [];
  const known = new Set(roles.map((role) => role.id));
  for (const id of wanted) {
    if (!known.has(id)) throw validation("One of those roles no longer exists.");
  }
  return wanted;
}

// ===== REPOSITORY (Base44) =====
const createRepository = createStaffRepository;

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const repo = createRepository(base44);

    // AUTHZ v1
    await requirePermission(repo, user, "staff_roles", "edit");

    const body = await req.json().catch(() => ({}));
    const userId = String(body?.user_id ?? "").trim();
    const email = String(body?.email ?? "").trim().toLowerCase();

    const target = userId
      ? await repo.findUserById(userId)
      : email
        ? await repo.findUserByEmail(email)
        : null;
    if (!target) {
      throw notFound(
        "No account with that email yet. They need to sign up or be invited from the Base44 dashboard first.",
      );
    }
    assertNotSelf(user.id, target.id, "roles");

    const roles = await repo.listRoles();
    const roleIds = normalizeRoleIds(body?.staff_role_ids, roles);
    const superRole = roles.find((role) => role.name === SUPER_ADMIN_ROLE) ?? null;

    const [current, allAssignments, allUsers] = await Promise.all([
      repo.listAssignments(target.id),
      repo.listAllAssignments(),
      repo.listAllUsers(),
    ]);

    const currentRoleIds = current.map((row) => row.staff_role_id);
    assertSuperAdminRemains({
      superRoleId: superRole?.id,
      targetUserId: target.id,
      currentlySuper: Boolean(superRole) && currentRoleIds.includes(superRole?.id),
      willRemainSuper: Boolean(superRole) && roleIds.includes(superRole?.id),
      assignments: allAssignments,
      users: allUsers,
    });

    for (const row of current) await repo.deleteAssignment(row.id);
    await repo.createAssignments(
      roleIds.map((roleId) => ({ user_id: target.id, staff_role_id: roleId })),
    );

    const updatedUser = await repo.updateUser(
      target.id,
      target.user_type === "staff" ? {} : { user_type: "staff" },
    );

    const roleNames = roles.filter((role) => roleIds.includes(role.id)).map((role) => role.name);
    const after = { user_id: target.id, roles: roleNames, status: updatedUser?.status ?? "active" };

    await repo.createAudit({
      actor_user_id: user.id,
      actor_role: user.role,
      action: "staff.roles_update",
      entity_type: "User",
      entity_id: target.id,
      before: {
        roles: roles.filter((role) => currentRoleIds.includes(role.id)).map((role) => role.name),
      },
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
        error: { code: "server", message: error?.message ?? "Could not update the roles." },
      },
      { status: 500 },
    );
  }
});