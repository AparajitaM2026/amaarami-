import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, validation, conflict, notFound } from "../../shared/accounts.ts";
import {
  createCatalogueRepository,
  auditRow,
  normalizeEpisodeInput,
  normalizeName,
  normalizeSlug,
} from "../../shared/catalogue.ts";

/**
 * episode_upsert — create or edit an episode; the number is unique per season.
 *
 * Contract: PUT /api/v1/admin/episodes → Episode
 * Permission: series.edit
 */

// ===== LOGIC (portable) =====
export async function upsertEpisode(repo, guard, user, input, req) {
  await guard("series", "edit");
  const season = await repo.getSeason(String(input?.season_id ?? ""));
  if (!season) throw validation("Choose a season first.");

  const fields = normalizeEpisodeInput(input);
  const id = String(input?.id ?? "");
  const existing = id ? await repo.getEpisode(id) : null;
  if (id && (!existing || existing.season_id !== season.id)) {
    throw notFound("That episode no longer exists.");
  }

  const clash = await repo.findEpisodeByNumber(season.id, fields.episode_number);
  if (clash && clash.id !== existing?.id) {
    throw conflict(
      `Episode ${fields.episode_number} already exists in season ${season.season_number}.`,
    );
  }

  const payload = {
    ...fields,
    season_id: season.id,
    title_id: season.title_id,
    status: existing?.status ?? "draft",
  };
  const saved = existing ? await repo.updateEpisode(existing.id, payload) : await repo.createEpisode(payload);
  await repo.createAudit(
    auditRow(user, req, {
      action: existing ? "catalogue.episode.update" : "catalogue.episode.create",
      entity_type: "Episode",
      entity_id: saved.id,
      before: existing ? { episode_number: existing.episode_number, name: existing.name } : null,
      after: { episode_number: fields.episode_number, name: fields.name },
    }),
  );
  return saved;
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createCatalogueRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await readBody(req);
    const data = await upsertEpisode(
      createRepository(base44),
      createPermissionGuard(base44, user),
      user,
      body,
      req,
    );
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});