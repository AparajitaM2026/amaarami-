import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, forbidden, readBody, validation } from "../../shared/accounts.ts";
import { createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import {
  promptForBatch,
  rawAnswerExcerpt,
  translationProblem,
  translationsFromModel,
} from "../../shared/translation.ts";

/**
 * i18n_generateDrafts — machine translation of missing interface strings.
 *
 * One call translates at most one batch (100 strings), so the page can show
 * progress and retry exactly the batch that failed. A row that is already
 * reviewed, or was typed by a human (source manual / import), is never
 * overwritten: only new keys and existing machine drafts are written.
 *
 * Contract: POST /api/v1/admin/i18n/{language}/generate
 * Permission: settings.edit
 */

export const BATCH_LIMIT = 100;
/** A batch that failed is retried once, in chunks this small. */
export const RETRY_BATCH = 25;

// ===== LOGIC (portable) =====
export function itemsToTranslate(input) {
  const rows = Array.isArray(input) ? input : Object.entries(input ?? {}).map(([key, source]) => ({ key, source }));
  return rows
    .map((row) => ({ key: String(row?.key ?? "").trim(), source: String(row?.source ?? row?.value ?? "") }))
    .filter((row) => row.key && row.source.trim())
    .slice(0, BATCH_LIMIT);
}

/** One request to the model. Never throws: a failure comes back as text. */
async function translateBatch(base44, { language, items, brandName }) {
  try {
    // No response_json_schema here on purpose: a schema whose keys are open
    // (additionalProperties) makes the model answer with an empty object, so
    // the batch is asked for as plain JSON text and parsed instead.
    const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt: promptForBatch({ language, entries: items, brandName }),
    });
    const answer = translationsFromModel(result);
    if (!Object.keys(answer).length) {
      console.error("[i18n_generateDrafts] empty answer", {
        language,
        count: items.length,
        answer: rawAnswerExcerpt(result),
      });
    }
    return { answer, error: "" };
  } catch (error) {
    const message = error?.message || "The translation service did not answer.";
    console.error("[i18n_generateDrafts] batch failed", {
      language,
      count: items.length,
      message,
      stack: String(error?.stack ?? "").slice(0, 800),
    });
    return { answer: {}, error: message };
  }
}

/** A stored row nobody may overwrite: reviewed, or typed by a human. */
export function isProtected(row) {
  if (!row) return false;
  return row.status === "reviewed" || row.source === "manual" || row.source === "import";
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user?.id) throw forbidden("Sign in to continue.");
    const body = await readBody(req);
    await requirePermission(createAuthzRepository(base44), user, "translations", "edit");

    const language = String(body?.language ?? "").trim().toLowerCase().slice(0, 8);
    if (!language || language === "en") throw validation("Choose a target language other than English.");

    const items = itemsToTranslate(body?.entries);
    if (!items.length) throw validation("There is nothing to translate in this batch.");

    const translations = base44.asServiceRole.entities.UiTranslation;
    const existing = await translations.filter(
      { language, key: { $in: items.map((item) => item.key) } },
      "-created_date",
      500,
    );
    const byKey = new Map(existing.map((row) => [row.key, row]));

    const pending = items.filter((item) => !isProtected(byKey.get(item.key)));
    const skipped = items.length - pending.length;
    if (!pending.length) {
      return Response.json({
        ok: true,
        data: { translated: 0, skipped, failed: [], generated: [] },
      });
    }

    const brandName = String(body?.brand_name ?? "");

    const first = await translateBatch(base44, { language, items: pending, brandName });
    let answer = first.answer;
    const failure = first.error;

    // A batch that failed, or came back with keys missing, is retried once —
    // in small chunks, which is what models handle most reliably.
    const unanswered = pending.filter((item) => !answer[item.key]);
    if (failure || unanswered.length) {
      const retryQueue = unanswered.length ? unanswered : pending;
      for (let index = 0; index < retryQueue.length; index += RETRY_BATCH) {
        const slice = retryQueue.slice(index, index + RETRY_BATCH);
        const retry = await translateBatch(base44, { language, items: slice, brandName });
        answer = { ...answer, ...retry.answer };
      }
    }

    const nothingAtAll = !Object.keys(answer).length;
    if (nothingAtAll) {
      return Response.json({
        ok: true,
        data: {
          translated: 0,
          skipped,
          failed: pending.map((item) => ({
            key: item.key,
            reason: failure || "The model returned no translation.",
          })),
          generated: [],
        },
      });
    }

    const actor = String(user.full_name || user.email || user.id);
    const now = new Date().toISOString();
    const generated = [];
    const failed = [];

    for (const item of pending) {
      const value = answer[item.key];
      if (!value) {
        failed.push({ key: item.key, reason: failure || "The model returned no translation." });
        continue;
      }
      const problem = translationProblem(item.source, value);
      if (problem) {
        failed.push({ key: item.key, reason: problem });
        continue;
      }
      const payload = {
        language,
        key: item.key,
        value,
        status: "draft",
        source: "ai_draft",
        updated_by: actor,
        updated_at: now,
      };
      const existingRow = byKey.get(item.key);
      if (existingRow) await translations.update(existingRow.id, payload);
      else await translations.create(payload);
      generated.push({ key: item.key, value });
    }

    return Response.json({
      ok: true,
      data: { translated: generated.length, skipped, failed, generated },
    });
  } catch (error) {
    return failureResponse(error);
  }
});