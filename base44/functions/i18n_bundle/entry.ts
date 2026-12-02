import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";

/**
 * i18n_bundle — the interface strings of one language, for the running app.
 *
 * Public: this is UI copy, not customer data. English is not served here — it
 * is the source compiled into the app — so "en" answers an empty bundle and the
 * client falls back to en.json, key by key.
 *
 * Drafts are served as well as reviewed strings: a machine draft reads better
 * to a subscriber than English does. The admin page is what marks them.
 *
 * Contract: GET /api/v1/i18n/{language}
 * Permission: public
 */

// ===== LOGIC (portable) =====
export function bundleFrom(rows) {
  const entries = {};
  for (const row of rows) {
    const value = String(row.value ?? "");
    if (!value.trim()) continue;
    entries[row.key] = value;
  }
  return entries;
}

/** A stamp that changes whenever this language's strings change. */
export function versionOf(rows) {
  const latest = rows.reduce(
    (newest, row) => {
      const stamp = String(row.updated_at ?? row.updated_date ?? "");
      return stamp > newest ? stamp : newest;
    },
    "",
  );
  return `${rows.length}-${latest}`;
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await readBody(req);
    const language = String(body?.language ?? "").trim().toLowerCase().slice(0, 8) || "en";
    if (language === "en") {
      return Response.json({ ok: true, data: { language, version: "", entries: {} } });
    }
    const rows = await base44.asServiceRole.entities.UiTranslation.filter(
      { language },
      "-updated_date",
      5000,
    );
    return Response.json({
      ok: true,
      data: { language, version: versionOf(rows), entries: bundleFrom(rows) },
    });
  } catch (error) {
    return failureResponse(error);
  }
});