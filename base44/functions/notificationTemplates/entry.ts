import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, forbidden, notFound, readBody, validation } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { auditRow, addDays, nowIso } from "../../shared/billing.ts";
import {
  createNotificationRepository,
  deliver,
  formatAmount,
  normalizeTemplateInput,
  renderTemplate,
  templateData,
  unknownPlaceholders,
} from "../../shared/notifications.ts";
import { createSupportRepository } from "../../shared/support.ts";

/**
 * notificationTemplates — list, save and "send test to me".
 *
 * Saving is blocked when a template uses a placeholder the renderer does not
 * know. Sending a test writes a real OutboundMessage to the simulated mailbox.
 *
 * Contract: /api/v1/admin/notification-templates
 * Permission: templates.view · templates.edit
 */

// ===== LOGIC (portable) =====
export const LANGUAGE_NAMES = { ar: "Arabic", hi: "Hindi", bn: "Bengali" };

export function sampleData({ user, account, branding, now = nowIso() }) {
  return {
    customer_name: user?.full_name || "Sample Customer",
    plan_name: "Sample Plan",
    amount: formatAmount(99900, account?.currency ?? "USD"),
    period_end: addDays(now, 30),
    title_name: "Sample Title",
    ticket_number: "TKT-000001",
    action_url: `${branding.public_url || ""}/account`,
    brand_name: branding.brand_name ?? "",
    support_url: `${branding.public_url || ""}/help/contact`,
  };
}

export function previewTemplate(template, data) {
  return {
    email_subject: renderTemplate(template.email_subject, data),
    email_body: renderTemplate(template.email_body, data),
    inapp_title: renderTemplate(template.inapp_title, data),
    inapp_body: renderTemplate(template.inapp_body, data),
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

    if (action === "list") {
      await requirePermission(authz, user, "templates", "view");
      const repo = createNotificationRepository(base44);
      const rows = await repo.listTemplates();
      return Response.json({
        ok: true,
        data: { items: rows, total: rows.length, page: 1, page_size: rows.length },
      });
    }

    if (action === "upsert") {
      await requirePermission(authz, user, "templates", "edit");
      const unknown = unknownPlaceholders(body);
      if (unknown.length) {
        throw validation(`Unknown placeholder {{${unknown[0]}}}. Remove it before saving.`);
      }
      const data = normalizeTemplateInput(body);
      const repo = createNotificationRepository(base44);
      const existing = body?.id ? await repo.getTemplateById(String(body.id)) : null;
      const saved = existing ? await repo.updateTemplate(existing.id, data) : await repo.createTemplate(data);
      await repo.createAudit(
        auditRow(user, {
          action: existing ? "notification_template.updated" : "notification_template.created",
          entity_type: "NotificationTemplate",
          entity_id: saved.id,
          before: existing ? { email_subject: existing.email_subject } : null,
          after: { key: saved.key, email_subject: saved.email_subject },
        }),
      );
      return Response.json({ ok: true, data: saved });
    }

    if (action === "sendTest") {
      await requirePermission(authz, user, "templates", "edit");
      const templates = createNotificationRepository(base44);
      const rows = await templates.listTemplates();
      const template = rows.find((row) => row.id === String(body?.id ?? "") || row.key === String(body?.key ?? ""));
      if (!template) throw notFound("That template no longer exists.");
      if (!user?.email) throw forbidden("Your sign-in has no email address.");

      const support = createSupportRepository(base44);
      const account = await support.findAccountByOwner(user.id);
      const branding = {
        public_url: (await templates.getPublicUrl()) || "",
        brand_name: (await templates.getSetting("brand.name")) ?? "",
      };
      const data = sampleData({ user, account, branding });
      const testTemplate = { ...template, channel_email: true, channel_inapp: false, is_transactional: true };
      const delivered = await deliver(templates, {
        account: account ?? { id: "", owner_user_id: user.id },
        user,
        template: testTemplate,
        data,
        referenceId: "",
      });
      await templates.createAudit(
        auditRow(user, {
          action: "notification_template.test_sent",
          entity_type: "NotificationTemplate",
          entity_id: template.id,
          before: null,
          after: { to: user.email, email: delivered.email },
        }),
      );
      return Response.json({ ok: true, data: { sent: delivered.email, to: user.email } });
    }

    if (action === "generateTranslation") {
      await requirePermission(authz, user, "templates", "edit");
      const language = String(body?.language ?? "").trim().slice(0, 8);
      const languageName = LANGUAGE_NAMES[language];
      if (!languageName) throw validation("Pick a target language first.");

      const templates = createNotificationRepository(base44);
      const sourceId = String(body?.id ?? "");
      const source = sourceId
        ? await templates.getTemplateById(sourceId)
        : (await templates.listTemplates()).find((row) => row.key === String(body?.key ?? ""));
      if (!source) throw notFound("That template no longer exists.");

      // Always translate from the English original, never from another translation.
      const base = (source.language || "en") === "en"
        ? source
        : (await templates.listTemplates()).find((row) => row.key === source.key && (row.language || "en") === "en") ?? source;

      const draft = await base44.asServiceRole.integrations.Core.InvokeLLM({
        prompt: [
          `You are a professional localisation editor for a subscription video streaming service.`,
          `Translate this notification copy from English into ${languageName}.`,
          ``,
          `Rules:`,
          `- Translate the meaning; keep the tone warm, brief and plain.`,
          `- Keep every {{placeholder}} exactly as written and untranslated, braces included.`,
          `- Keep HTML tags and line breaks exactly as they are.`,
          `- Do not add or remove fields.`,
          ``,
          `English:`,
          JSON.stringify({
            name: base.name,
            email_subject: base.email_subject,
            email_body: base.email_body,
            inapp_title: base.inapp_title,
            inapp_body: base.inapp_body,
          }),
        ].join("\n"),
        response_json_schema: {
          type: "object",
          properties: {
            name: { type: "string" },
            email_subject: { type: "string" },
            email_body: { type: "string" },
            inapp_title: { type: "string" },
            inapp_body: { type: "string" },
          },
          required: ["email_subject", "inapp_title"],
        },
      });

      const translated = typeof draft === "string" ? JSON.parse(draft) : draft ?? {};
      const merged = { ...base, ...translated, key: base.key, language };
      // The same placeholder rule every language: an unknown token blocks the draft.
      const unknown = unknownPlaceholders(merged);
      if (unknown.length) {
        throw validation(`The draft used an unknown placeholder {{${unknown[0]}}}. Regenerate it.`);
      }

      const payload = normalizeTemplateInput(merged);
      const all = await templates.listTemplates();
      const existing = all.find((row) => row.key === base.key && (row.language || "en") === language) ?? null;
      const saved = existing
        ? await templates.updateTemplate(existing.id, payload)
        : await templates.createTemplate(payload);
      await templates.createAudit(
        auditRow(user, {
          action: "notification_template.translated",
          entity_type: "NotificationTemplate",
          entity_id: saved.id,
          before: null,
          after: { key: saved.key, language },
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