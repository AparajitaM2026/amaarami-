import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, notFound, readBody, validation } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { auditRow } from "../../shared/billing.ts";
import { createSubscriberRepository } from "../../shared/subscribers.ts";

/**
 * accountNote_add — an internal staff note on one account. Never shown to the
 * subscriber. Audited.
 *
 * Contract: POST /api/v1/admin/subscribers/{id}/notes
 * Permission: subscribers.edit
 */

// ===== LOGIC (portable) =====
export async function addAccountNote(repo, user, input) {
  const accountId = String(input?.account_id ?? "");
  const body = String(input?.body ?? "").trim();
  if (body.length < 2) throw validation("Write the note first.");
  if (body.length > 2000) throw validation("Notes are limited to 2000 characters.");
  const account = accountId ? await repo.getAccount(accountId) : null;
  if (!account) throw notFound("That account no longer exists.");

  const note = await repo.createNote({
    account_id: account.id,
    author_user_id: user.id,
    // Always the signed-in staff member, never anything the form sends.
    author_name: String(user.full_name || user.email || "").slice(0, 160),
    body,
  });
  await repo.createAudit(
    auditRow(user, {
      action: "account.note_added",
      entity_type: "AccountNote",
      entity_id: note.id,
      before: null,
      after: { account_id: account.id, characters: body.length },
    }),
  );
  return note;
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createSubscriberRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    await requirePermission(createAuthzRepository(base44), user, "subscribers", "edit");
    const body = await readBody(req);
    const data = await addAccountNote(createRepository(base44), user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});