import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, forbidden, readBody, validation } from "../../shared/accounts.ts";
import { createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { normalizeEntryList, validateEntries } from "../../shared/translation.ts";

/**
 * i18n_admin — the translation editor behind Admin → System → Translations.
 *
 * Reads every stored string of one language; writes a single string, a bulk
 * "mark reviewed", or an imported dictionary. It never invents text: drafts
 * come from i18n_generateDrafts, and every write is attributed.
 *
 * Contract: GET  /api/v1/admin/i18n/{language}            (action list)
 *           POST /api/v1/admin/i18n/{language}/{key}      (upsert · review · import)
 * Permission: settings.view to read, settings.edit to write (Super Admin, or a
 * role granted the settings module — the Content Manager role needs it).
 */

const MAX_ROWS = 5000;
const MAX_IMPORT = 3000;

// ===== LOGIC (portable) =====
export function languageOf(input) {
  const language = String(input ?? "").trim().toLowerCase().slice(0, 8);
  if (!language) throw validation("Which language?");
  if (language === "en") throw validation("English is the source language; edit en.json instead.");
  return language;
}

export function rowView(row) {
  return {
    id: row.id,
    key: row.key,
    value: row.value ?? "",
    status: row.status === "reviewed" ? "reviewed" : "draft",
    source: row.source ?? "manual",
    updated_by: row.updated_by ?? "",
    updated_at: row.updated_at ?? row.updated_date ?? "",
  };
}

/**
 * What an import would change: one line per key, plus the keys that cannot be
 * applied and why. Preview and apply run the same function, so the preview is
 * exactly what apply will do.
 */
export function importPlan({ entries, sources, existing }) {
  const byKey = new Map(existing.map((row) => [row.key, row]));
  const { valid, invalid } = validateEntries({ entries, sources });
  const changes = [];
  for (const { key, value } of valid) {
    const before = byKey.get(key)?.value ?? "";
    if (before === value) continue;
    changes.push({ key, before, after: value, kind: before ? "update" : "create" });
  }
  return { changes, invalid };
}

async function saveRow(translations, existing, payload) {
  if (existing) return translations.update(existing.id, payload);
  return translations.create(payload);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user?.id) throw forbidden("Sign in to continue.");
    const body = await readBody(req);
    const action = String(body?.action ?? "list");
    const writable = action !== "list";

    const authz = createAuthzRepository(base44);
    await requirePermission(authz, user, "translations", writable ? "edit" : "view");

    const language = languageOf(body?.language);
    const translations = base44.asServiceRole.entities.UiTranslation;
    const actor = String(user.full_name || user.email || user.id);
    const now = new Date().toISOString();

    if (action === "list") {
      const rows = await translations.filter({ language }, "key", MAX_ROWS);
      return Response.json({ ok: true, data: { language, items: rows.map(rowView) } });
    }

    if (action === "upsert") {
      const key = String(body?.key ?? "").trim();
      const value = String(body?.value ?? "");
      if (!key) throw validation("Which key?");
      const status = body?.status === "reviewed" ? "reviewed" : "draft";
      const rows = await translations.filter({ language, key }, "-created_date", 1);
      const payload = {
        language,
        key,
        value,
        status,
        source: "manual",
        updated_by: actor,
        updated_at: now,
      };
      await saveRow(translations, rows[0], payload);
      return Response.json({ ok: true, data: rowView(payload) });
    }

    if (action === "review") {
      const keys = Array.isArray(body?.keys) ? body.keys.map(String).slice(0, 500) : [];
      if (!keys.length) throw validation("Select at least one key.");
      await translations.updateMany(
        { language, key: { $in: keys } },
        { $set: { status: "reviewed", updated_by: actor, updated_at: now } },
      );
      return Response.json({ ok: true, data: { reviewed: keys.length } });
    }

    if (action === "stats") {
      const rows = await translations.list("language", MAX_ROWS);
      const counts = {};
      for (const row of rows) {
        const code = String(row.language ?? "");
        if (!code) continue;
        counts[code] ??= { language: code, translated: 0, draft: 0, reviewed: 0 };
        if (!String(row.value ?? "").trim()) continue;
        counts[code].translated += 1;
        if (row.status === "reviewed") counts[code].reviewed += 1;
        else counts[code].draft += 1;
      }
      const wanted = Array.isArray(body?.languages) ? body.languages.map(String) : Object.keys(counts);
      return Response.json({
        ok: true,
        data: {
          languages: wanted.map(
            (code) => counts[code] ?? { language: code, translated: 0, draft: 0, reviewed: 0 },
          ),
        },
      });
    }

    if (action === "import_preview" || action === "import_apply") {
      const requested = normalizeEntryList(body?.entries ?? {});
      if (!requested.length) throw validation("The file has no strings.");
      if (requested.length > MAX_IMPORT) throw validation("Import at most 3000 strings at a time.");

      const existing = await translations.filter({ language }, "key", MAX_ROWS);
      const plan = importPlan({
        entries: requested,
        sources: body?.sources ?? {},
        existing,
      });
      if (action === "import_preview") {
        return Response.json({
          ok: true,
          data: { changes: plan.changes.slice(0, 1000), invalid: plan.invalid },
        });
      }

      const byKey = new Map(existing.map((row) => [row.key, row]));
      let applied = 0;
      for (const change of plan.changes) {
        await saveRow(translations, byKey.get(change.key), {
          language,
          key: change.key,
          value: change.after,
          status: "draft",
          source: "import",
          updated_by: actor,
          updated_at: now,
        });
        applied += 1;
      }
      return Response.json({
        ok: true,
        data: { applied, skipped: plan.invalid.length },
      });
    }

    throw validation("Unknown action.");
  } catch (error) {
    return failureResponse(error);
  }
});