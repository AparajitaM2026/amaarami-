import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  SUPER_ADMIN_ROLE,
  authzFailure,
  notFound,
  normalizeStaffStatus,
  requirePermission,
} from "../../shared/authz.ts";
import {
  assertNotSelf,
  assertSuperAdminRemains,
  createStaffRepository,
} from "../../shared/staff.ts";

/**
 * staff_setStatus — suspend or reactivate a staff account.
 *
 * Contract: PATCH /api/v1/admin/staff/{user_id}/status → { user_id, status }
 * Permission: staff_roles.edit
 */

// ===== LOGIC (portable) =====
export function isSuperAdminHolder(superRoleId, assignments) {
  return Boolean(superRoleId) && assignments.some((row) => row.staff_role_id === superRoleId);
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
    if (!userId) throw notFound("A user id is required.");
    const nextStatus = normalizeStaffStatus(body);

    const target = await repo.findUserById(userId);
    if (!target) throw notFound("That person no longer has an account.");
    assertNotSelf(user.id, target.id, "status");

    const [roles, targetAssignments, allAssignments, allUsers] = await Promise.all([
      repo.listRoles(),
      repo.listAssignments(target.id),
      repo.listAllAssignments(),
      repo.listAllUsers(),
    ]);

    const superRole = roles.find((role) => role.name === SUPER_ADMIN_ROLE) ?? null;
    assertSuperAdminRemains({
      superRoleId: superRole?.id,
      targetUserId: target.id,
      currentlySuper: isSuperAdminHolder(superRole?.id, targetAssignments),
      willRemainSuper: nextStatus === "active",
      assignments: allAssignments,
      users: allUsers,
    });

    const updated = await repo.updateUser(target.id, { status: nextStatus });

    await repo.createAudit({
      actor_user_id: user.id,
      actor_role: user.role,
      action: "staff.status_update",
      entity_type: "User",
      entity_id: target.id,
      before: { status: target.status ?? "active" },
      after: { status: nextStatus },
      ip: (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim(),
      occurred_at: new Date().toISOString(),
    });

    return Response.json({
      ok: true,
      data: { user_id: target.id, status: updated?.status ?? nextStatus },
    });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return Response.json(
      {
        ok: false,
        error: { code: "server", message: error?.message ?? "Could not update the status." },
      },
      { status: 500 },
    );
  }
});