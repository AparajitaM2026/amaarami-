import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createMessageProvider } from "../../shared/integration.ts";
import {
  authzFailure,
  createAuthzRepository,
  requirePermission,
} from "../../shared/authz.ts";

/**
 * message_send — hand a message to the MessageProvider simulator. It is
 * recorded in OutboundMessage for the dev mailbox and never leaves the system.
 *
 * Contract: POST /api/v1/internal/messages → OutboundMessage
 * Permission: admin (the dev mailbox form). Internal callers in later steps call
 * the LOGIC section directly with their own repository.
 */

// ===== LOGIC (portable) =====
class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.code = "validation";
  }
}

const CHANNELS = ["email", "sms", "push", "in_app", "whatsapp"];

export function normalizeMessageInput(input) {
  const channel = String(input?.channel ?? "");
  const recipient = String(input?.recipient ?? "").trim();
  if (!CHANNELS.includes(channel)) throw new ValidationError("Choose a valid channel.");
  if (!recipient) throw new ValidationError("A recipient is required.");
  if (recipient.length > 200) throw new ValidationError("That recipient is too long.");
  const variables = input?.variables;
  return {
    channel,
    recipient,
    template_code: String(input?.template_code ?? "").slice(0, 100),
    subject: String(input?.subject ?? "").slice(0, 200),
    body: String(input?.body ?? "").slice(0, 4000),
    variables:
      variables && typeof variables === "object" && !Array.isArray(variables) ? variables : {},
  };
}

export async function sendMessage(provider, input) {
  return provider.send(normalizeMessageInput(input));
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  const messages = base44.asServiceRole.entities.OutboundMessage;
  const auditLog = base44.asServiceRole.entities.AuditLog;
  return {
    async createMessage(data) {
      return messages.create(data);
    },
    async createAudit(entry) {
      return auditLog.create(entry);
    },
  };
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    // AUTHZ v1
    const user = await base44.auth.me().catch(() => null);
    try {
      await requirePermission(createAuthzRepository(base44), user, "dev_mailbox", "create");
    } catch (error) {
      const failure = authzFailure(error);
      if (failure) return Response.json(failure.body, { status: failure.status });
      throw error;
    }

    const body = await req.json().catch(() => ({}));
    const repo = createRepository(base44);
    const message = await sendMessage(createMessageProvider(repo), body);

    await repo.createAudit({
      actor_user_id: user.id,
      actor_role: user.role,
      action: "message.send",
      entity_type: "OutboundMessage",
      entity_id: message.id,
      before: null,
      after: message,
      ip: (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim(),
      occurred_at: new Date().toISOString(),
    });

    return Response.json({ ok: true, data: message });
  } catch (error) {
    if (error?.code === "validation") {
      return Response.json(
        { ok: false, error: { code: "validation", message: error.message } },
        { status: 400 },
      );
    }
    return Response.json(
      {
        ok: false,
        error: { code: "server", message: error?.message ?? "Could not record the message." },
      },
      { status: 500 },
    );
  }
});