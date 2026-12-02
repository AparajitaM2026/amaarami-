import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  authenticate,
  failureResponse,
  readBody,
  createAccountsRepository,
  readSettingValue,
  auditEntry,
  MARKETING_CONSENTS,
  validation,
} from "../../shared/accounts.ts";

/**
 * consent_update — marketing consents only; every change is a new record.
 *
 * Contract: POST /api/v1/me/consents → ConsentRecord
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export async function updateConsentLogic(repo, user, input, req) {
  const consentType = String(input?.consent_type ?? "");
  if (!MARKETING_CONSENTS.includes(consentType)) {
    throw validation("Only marketing consents can be changed here.");
  }
  const granted = Boolean(input?.is_granted);
  const policyVersion = await readSettingValue(repo, "legal.policy_version", "2026-11");
  const record = await repo.createConsent({
    user_id: user.id,
    consent_type: consentType,
    policy_version: policyVersion,
    is_granted: granted,
    recorded_at: new Date().toISOString(),
  });
  await repo.createAudit(
    auditEntry(user, req, {
      action: "consent.update",
      entity_type: "ConsentRecord",
      entity_id: record.id,
      before: null,
      after: { consent_type: consentType, is_granted: granted },
    }),
  );
  return record;
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createAccountsRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await authenticate(base44);
    const body = await readBody(req);
    const repo = createRepository(base44);
    const data = await updateConsentLogic(repo, user, body, req);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});