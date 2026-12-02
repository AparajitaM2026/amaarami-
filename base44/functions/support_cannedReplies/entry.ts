import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, notFound, readBody, validation } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { auditRow } from "../../shared/billing.ts";
import { TICKET_CATEGORIES, cannedPlaceholdersUsed, createSupportRepository } from "../../shared/support.ts";

/**
 * support_cannedReplies — list, create, edit and deactivate canned replies.
 *
 * Contract: /api/v1/admin/support/canned-replies
 * Permission: canned_replies.view · canned_replies.create/edit
 */

export const CANNED_PLACEHOLDERS = Object.freeze(["customer_name", "ticket_number", "plan_name", "help_url"]);

// ===== LOGIC (portable) =====
export function normalizeCannedInput(input) {
  const title = String(input?.title ?? "").trim();
  const body = String(input?.body ?? "").trim();
  if (!title) throw validation("Give the reply a title.");
  if (!body) throw validation("Write the reply.");
  if (body.length > 5000) throw validation("Replies are limited to 5000 characters.");
  const unknown = cannedPlaceholdersUsed(body).filter((key) => !CANNED_PLACEHOLDERS.includes(key));
  if (unknown.length) throw validation(`Unknown placeholder {{${unknown[0]}}}.`);
  return {
    title: title.slice(0, 120),
    body,
    category: TICKET_CATEGORIES.includes(String(input?.category)) ? String(input.category) : "other",
    is_active: input?.is_active !== false,
  };
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await readBody(req);
    const action = String(body?.action ?? "list");
    const authz = createAuthzRepository(base44);
    const repo = createSupportRepository(base44);

    if (action === "list") {
      await requirePermission(authz, user, "canned_replies", "view");
      const rows = await repo.listCanned();
      return Response.json({
        ok: true,
        data: { items: rows, total: rows.length, page: 1, page_size: rows.length, placeholders: CANNED_PLACEHOLDERS },
      });
    }

    if (action === "upsert") {
      const existing = body?.id ? await repo.getCanned(String(body.id)) : null;
      await requirePermission(authz, user, "canned_replies", existing ? "edit" : "create");
      const data = normalizeCannedInput(body);
      const saved = existing ? await repo.updateCanned(existing.id, data) : await repo.createCanned(data);
      await repo.createAudit(
        auditRow(user, {
          action: existing ? "canned_reply.updated" : "canned_reply.created",
          entity_type: "CannedReply",
          entity_id: saved.id,
          before: existing ? { title: existing.title, is_active: existing.is_active } : null,
          after: { title: saved.title, is_active: saved.is_active },
        }),
      );
      return Response.json({ ok: true, data: saved });
    }

    if (action === "deactivate") {
      await requirePermission(authz, user, "canned_replies", "edit");
      const existing = await repo.getCanned(String(body?.id ?? ""));
      if (!existing) throw notFound("That reply no longer exists.");
      const saved = await repo.updateCanned(existing.id, { is_active: false });
      await repo.createAudit(
        auditRow(user, {
          action: "canned_reply.deactivated",
          entity_type: "CannedReply",
          entity_id: saved.id,
          before: { is_active: true },
          after: { is_active: false },
        }),
      );
      return Response.json({ ok: true, data: saved });
    }

    throw validation("Unknown action.");
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});