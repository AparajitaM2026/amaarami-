import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, validation } from "../../shared/accounts.ts";
import {
  createCatalogueRepository,
  decorateTitles,
  isAvailableInCountry,
  paginate,
  moduleForType,
  TITLE_TYPES,
} from "../../shared/catalogue.ts";

/**
 * titles_list — the catalogue table, filtered and paged.
 *
 * Contract: GET /api/v1/admin/titles → ListResult<Title + name, primary_genre,
 *   maturity_code, season_count, episode_count>
 * Permission: titles.view for movies, series.view for series
 */

// ===== LOGIC (portable) =====
export async function listTitles(repo, guard, input) {
  const type = String(input?.type ?? "");
  if (type && !TITLE_TYPES.includes(type)) throw validation("Unknown title type.");

  if (type) {
    await guard(moduleForType(type), "view");
  } else {
    try {
      await guard("titles", "view");
    } catch {
      await guard("series", "view");
    }
  }

  let rows = (await repo.listTitles(type ? { type } : {}, "-updated_date", 500)).filter(
    (row) => !row.deleted_at,
  );

  const status = String(input?.status ?? "");
  if (status) rows = rows.filter((row) => row.status === status);

  const year = Number(input?.year);
  if (Number.isFinite(year) && year > 0) rows = rows.filter((row) => Number(row.release_year) === year);

  const genreId = String(input?.genre_id ?? "");
  if (genreId) {
    const links = await repo.listTitleGenresByGenre(genreId);
    const allowed = new Set(links.map((row) => row.title_id));
    rows = rows.filter((row) => allowed.has(row.id));
  }

  const language = String(input?.language ?? "").trim().toLowerCase();
  if (language) {
    const localizations = await repo.listLocalizationsByLanguage(language);
    const allowed = new Set(localizations.map((row) => row.title_id));
    rows = rows.filter((row) => allowed.has(row.id));
  }

  const country = String(input?.available_in_country ?? "").trim().toUpperCase();
  if (country) {
    rows = rows.filter((row) => isAvailableInCountry(row.territory_mode, row.territories, country));
  }

  let decorated = await decorateTitles(repo, rows);

  const search = String(input?.search ?? "").trim().toLowerCase();
  if (search) {
    decorated = decorated.filter(
      (row) =>
        String(row.name ?? "").toLowerCase().includes(search) ||
        String(row.original_title ?? "").toLowerCase().includes(search) ||
        String(row.slug ?? "").toLowerCase().includes(search),
    );
  }

  return paginate(decorated, input?.page, input?.page_size ?? 25);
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
    const data = await listTitles(createRepository(base44), createPermissionGuard(base44, user), body);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});