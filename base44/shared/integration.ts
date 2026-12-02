/**
 * Integration event engine — portability layer shared by
 * integration_receiveEvent and simulator_emitTestEvent.
 *
 * Portable: no Base44 import. Every function receives a repository object with
 * create / update / findByExternalId / createMessage, so the Node.js API can
 * reuse this file untouched.
 *
 * Canonical signing payload (key order matters, sign exactly this):
 *   JSON.stringify({ provider, capability, event_type, external_id, payload })
 *
 * Webhook signature: HMAC-SHA256 hex of that string, keyed with the shared
 * simulator secret.
 */

export const HANDLERS = {
  "test.ping": async () => ({ handled: true }),

  // P11: the VideoProvider simulator's status changes.
  "video.asset.ready": async (record, repo) => {
    if (!repo?.applyVideoEvent) throw new Error("No video asset handler on this repository.");
    await repo.applyVideoEvent(record.payload, "ready");
  },
  "video.asset.failed": async (record, repo) => {
    if (!repo?.applyVideoEvent) throw new Error("No video asset handler on this repository.");
    await repo.applyVideoEvent(record.payload, "failed");
  },

  // P20–P23: the PaymentProvider simulator. The billing repository owns the
  // subscription state machine, the transaction and the invoice.
  "payment.succeeded": async (record, repo) => {
    if (!repo?.applyPaymentEvent) throw new Error("No payment handler on this repository.");
    await repo.applyPaymentEvent(record, new Date().toISOString());
  },
  "payment.failed": async (record, repo) => {
    if (!repo?.applyPaymentEvent) throw new Error("No payment handler on this repository.");
    await repo.applyPaymentEvent(record, new Date().toISOString());
  },
  "payment.pending": async (record, repo) => {
    if (!repo?.applyPaymentEvent) throw new Error("No payment handler on this repository.");
    await repo.applyPaymentEvent(record, new Date().toISOString());
  },
};

function toHex(buffer) {
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function hmacHex(secret, message) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return toHex(signature);
}

export function canonicalPayload(input) {
  return JSON.stringify({
    provider: input.provider ?? null,
    capability: input.capability ?? null,
    event_type: input.event_type ?? null,
    external_id: input.external_id ?? null,
    payload: input.payload ?? {},
  });
}

export async function isSignatureValid(secret, input, signature) {
  if (!secret || typeof signature !== "string" || signature.length === 0) return false;
  const expected = await hmacHex(secret, canonicalPayload(input));
  const given = signature.toLowerCase();
  if (expected.length !== given.length) return false;
  let mismatch = 0;
  for (let index = 0; index < expected.length; index += 1) {
    mismatch |= expected.charCodeAt(index) ^ given.charCodeAt(index);
  }
  return mismatch === 0;
}

/** Runs the registry handler for one stored event and records the outcome. */
export async function runHandler(repo, record, nowIso) {
  const handler = HANDLERS[record.event_type];
  if (!handler) {
    return repo.update(record.id, {
      processing_status: "failed",
      processed_at: nowIso,
      error_message: `No handler registered for ${record.event_type}.`,
    });
  }
  try {
    await handler(record, repo);
    return repo.update(record.id, {
      processing_status: "processed",
      processed_at: nowIso,
      error_message: "",
    });
  } catch (error) {
    return repo.update(record.id, {
      processing_status: "failed",
      processed_at: nowIso,
      error_message: error?.message ?? "The handler failed.",
    });
  }
}

/**
 * The whole receive pipeline: signature check, idempotency, store, handle.
 * Returns { status, record, duplicate } — status 401 means a bad signature.
 */
export async function receiveEvent(repo, input, { secret, nowIso }) {
  const event = {
    provider: String(input?.provider ?? ""),
    capability: input?.capability ? String(input.capability) : null,
    event_type: String(input?.event_type ?? ""),
    external_id: String(input?.external_id ?? ""),
    payload: input?.payload && typeof input.payload === "object" ? input.payload : {},
  };
  if (!event.provider || !event.event_type || !event.external_id) {
    throw new Error("provider, event_type and external_id are required.");
  }

  const valid = await isSignatureValid(secret, event, input?.signature);

  if (!valid) {
    const record = await repo.create({
      ...event,
      is_signature_valid: false,
      processing_status: "failed",
      processed_at: nowIso,
      error_message: "Signature mismatch.",
      is_simulated: true,
    });
    return { status: 401, record, duplicate: false };
  }

  const existing = await repo.findByExternalId(event.provider, event.external_id);
  if (existing) {
    return { status: 200, record: existing, duplicate: true };
  }

  const created = await repo.create({
    ...event,
    is_signature_valid: true,
    processing_status: "received",
    is_simulated: true,
  });

  return { status: 200, record: await runHandler(repo, created, nowIso), duplicate: false };
}

/** The MessageProvider simulator: records the message, sends nothing. */
export function createMessageProvider(repo) {
  return {
    async send({ channel, recipient, template_code, subject, body, variables }) {
      return repo.createMessage({
        channel,
        recipient,
        template_code,
        payload: { subject: subject ?? "", body: body ?? "", variables: variables ?? {} },
        status: "simulated",
        provider: "simulator",
        provider_message_id: `sim_${crypto.randomUUID()}`,
        is_simulated: true,
      });
    },
  };
}