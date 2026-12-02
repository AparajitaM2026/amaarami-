import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import {
  failureResponse,
  readBody,
  createAccountsRepository,
  auditEntry,
  validation,
  notFound,
} from "../../shared/accounts.ts";

/**
 * admin_avatar_upsert — create or edit an avatar. The image is uploaded by the
 * admin screen through storageService first; this function stores the pair.
 *
 * Contract: PUT /api/v1/admin/avatars → Avatar
 * Permission: profiles_devices.edit
 */

// ===== LOGIC (portable) =====
export function normalizeAvatarInput(input) {
  const name = String(input?.name ?? "").trim();
  if (!name) throw validation("Give the avatar a name.");
  if (name.length > 60) throw validation("Avatar names are limited to 60 characters.");
  const imageKey = String(input?.image_key ?? "").trim();
  const imageUrl = String(input?.image_url ?? "").trim();
  return {
    name,
    image_key: imageKey,
    image_url: imageUrl,
    is_kids_safe: Boolean(input?.is_kids_safe),
    is_active: input?.is_active !== false,
    sort_order: Number.isFinite(Number(input?.sort_order)) ? Number(input.sort_order) : 0,
  };
}

export async function upsertAvatar(repo, user, input, req) {
  const fields = normalizeAvatarInput(input);
  const id = String(input?.id ?? "");

  if (id) {
    const existing = await repo.getAvatar(id);
    if (!existing) throw notFound("That avatar no longer exists.");
    const patch = { ...fields };
    if (!fields.image_url) {
      patch.image_url = existing.image_url;
      patch.image_key = existing.image_key;
    }
    const updated = await repo.updateAvatar(id, patch);
    await repo.createAudit(
      auditEntry(user, req, {
        action: "admin.avatar.update",
        entity_type: "Avatar",
        entity_id: id,
        before: { name: existing.name, is_kids_safe: existing.is_kids_safe, is_active: existing.is_active },
        after: { name: patch.name, is_kids_safe: patch.is_kids_safe, is_active: patch.is_active },
      }),
    );
    return updated;
  }

  if (!fields.image_url) throw validation("Upload an image for the avatar.");
  const created = await repo.createAvatar(fields);
  await repo.createAudit(
    auditEntry(user, req, {
      action: "admin.avatar.create",
      entity_type: "Avatar",
      entity_id: created.id,
      before: null,
      after: { name: fields.name, is_kids_safe: fields.is_kids_safe },
    }),
  );
  return created;
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createAccountsRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    try {
      await requirePermission(createAuthzRepository(base44), user, "profiles_devices", "edit");
    } catch (error) {
      const failure = authzFailure(error);
      if (failure) return Response.json(failure.body, { status: failure.status });
      throw error;
    }
    const body = await readBody(req);
    const repo = createRepository(base44);
    const data = await upsertAvatar(repo, user, body, req);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});