import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody, validation } from "../../shared/accounts.ts";
import {
  SUPER_ADMIN_ROLE,
  VIEW_AS_ENVIRONMENT,
  authzFailure,
  createAuthzRepository,
  forbidden,
  getEnvironment,
  isOwner,
  unauthenticated,
  viewAsPermissions,
} from "../../shared/authz.ts";

/**
 * devViewAs_set — lets a Super Admin work as any staff role in a development
 * build, so roles can be tested before the app is published.
 *
 * The whole backend obeys it: requirePermission checks the selected role, and
 * every audited action records `view_as_role`. Outside development the call is
 * refused, so a stale value can never take effect in production.
 *
 * Contract: POST /api/v1/dev/view-as-role { role_id } ("" clears it)
 * Permission: Super Admin, development environment only.
 */

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) throw unauthenticated();
    if (!isOwner(user)) throw forbidden("Only a Super Admin can view as a role.");

    if ((await getEnvironment(base44)) !== VIEW_AS_ENVIRONMENT) {
      throw forbidden("Viewing as a role is only available in development.");
    }

    const body = await readBody(req);
    const roleId = String(body?.role_id ?? "").trim();
    let patch = { view_as_role_id: "", view_as_role_name: "" };
    if (roleId) {
      const roles = await base44.asServiceRole.entities.StaffRole.filter({ id: roleId }, "name", 1);
      const role = roles[0];
      if (!role) throw validation("That staff role does not exist.");
      if (role.name === SUPER_ADMIN_ROLE) {
        // Super Admin is the real access: "view as Super Admin" is simply off.
        patch = { view_as_role_id: "", view_as_role_name: "" };
      } else {
        patch = { view_as_role_id: role.id, view_as_role_name: role.name };
      }
    }

    await base44.asServiceRole.entities.User.update(user.id, patch);

    await base44.asServiceRole.entities.AuditLog.create({
      actor_user_id: user.id,
      actor_role: user.role,
      view_as_role: patch.view_as_role_name,
      action: "staff.view_as_role",
      entity_type: "User",
      entity_id: user.id,
      before: { view_as_role: user.view_as_role_name ?? "" },
      after: { view_as_role: patch.view_as_role_name },
      ip: (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim(),
      occurred_at: new Date().toISOString(),
    });

    return Response.json({
      ok: true,
      data: {
        view_as_role: patch.view_as_role_name,
        permissions: patch.view_as_role_id
          ? await viewAsPermissions(createAuthzRepository(base44), patch.view_as_role_id)
          : null,
      },
    });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});