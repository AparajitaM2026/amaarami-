/**
 * Homepage builder + banners — input normalisation and list decoration.
 * Portable logic: the admin functions call it, nothing here imports Base44.
 */
import { optionalText, toIsoOrNull } from "./catalogue.ts";
import { BANNER_CTAS, HOMEPAGE_ROW_TYPES } from "./discovery.ts";
import { validation } from "./accounts.ts";

const ROW_TYPES_NEEDING_SOURCE = Object.freeze(["genre", "collection"]);

export function normalizeOrder(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

export function normalizeMarketList(value) {
  return [...new Set((Array.isArray(value) ? value : []).map((code) => String(code).trim().toUpperCase()).filter(Boolean))];
}

export function normalizeTierList(value) {
  return [...new Set((Array.isArray(value) ? value : []).map(Number).filter((n) => Number.isFinite(n) && n > 0))];
}

export function normalizeRowInput(input = {}) {
  const name = optionalText(input.name, 120);
  if (!name) throw validation("Give the row a name.");

  const rowType = String(input.row_type ?? "");
  if (!HOMEPAGE_ROW_TYPES.includes(rowType)) throw validation("Choose a row type.");

  const sourceRef = String(input.source_ref_id ?? "").trim();
  if (ROW_TYPES_NEEDING_SOURCE.includes(rowType) && !sourceRef) {
    throw validation(rowType === "genre" ? "Choose a genre." : "Choose a collection.");
  }

  return {
    name,
    row_type: rowType,
    source_ref_id: ROW_TYPES_NEEDING_SOURCE.includes(rowType) ? sourceRef : "",
    // A live_channels row may show one channel category only.
    live_category: rowType === "live_channels" ? optionalText(input.live_category, 30) : "",
    sort_order: normalizeOrder(input.sort_order),
    target_markets: normalizeMarketList(input.target_markets),
    is_kids_row: Boolean(input.is_kids_row),
    max_items: Math.min(50, Math.max(1, Number(input.max_items) || 20)),
    active_from: toIsoOrNull(input.active_from),
    active_to: toIsoOrNull(input.active_to),
    is_active: input.is_active === undefined ? true : Boolean(input.is_active),
  };
}

export function normalizeBannerInput(input = {}) {
  const titleId = String(input.title_id ?? "").trim();
  if (!titleId) throw validation("Choose a title.");

  const ctaAction = BANNER_CTAS.includes(input.cta_action) ? input.cta_action : "play";
  const headline = optionalText(input.headline, 160);
  const subheadline = optionalText(input.subheadline, 300);
  const ctaLabel = optionalText(input.cta_label, 40);

  if (headline && headline.length > 160) throw validation("The headline is too long.");
  if (subheadline && subheadline.length > 300) throw validation("The subheadline is too long.");

  return {
    title_id: titleId,
    headline,
    subheadline,
    cta_label: ctaLabel,
    cta_action: ctaAction,
    image_key: optionalText(input.image_key, 300),
    image_url: optionalText(input.image_url, 600),
    mobile_image_key: optionalText(input.mobile_image_key, 300),
    mobile_image_url: optionalText(input.mobile_image_url, 600),
    target_markets: normalizeMarketList(input.target_markets),
    plan_tiers: normalizeTierList(input.plan_tiers),
    is_kids_only: Boolean(input.is_kids_only),
    sort_order: normalizeOrder(input.sort_order),
    active_from: toIsoOrNull(input.active_from),
    active_to: toIsoOrNull(input.active_to),
    is_active: input.is_active === undefined ? true : Boolean(input.is_active),
  };
}

/** The ordered id list for a reorder call, validated as a complete set. */
export function normalizeReorder(ids, knownIds) {
  const list = (Array.isArray(ids) ? ids : []).map(String);
  const known = new Set(knownIds);
  if (!list.length) throw validation("Nothing to reorder.");
  if (list.some((id) => !known.has(id))) throw validation("Unknown row in the new order.");
  return list;
}

export function decorateRows(rows, { genres, collections, rowItems, titles }) {
  const genreById = new Map((genres ?? []).map((row) => [row.id, row]));
  const collectionById = new Map((collections ?? []).map((row) => [row.id, row]));
  const titleById = new Map((titles ?? []).map((row) => [row.id, row]));

  return rows.map((row) => {
    const items = (rowItems ?? []).filter((item) => item.row_id === row.id);
    const source =
      row.row_type === "genre"
        ? genreById.get(row.source_ref_id)?.name
        : row.row_type === "collection"
          ? collectionById.get(row.source_ref_id)?.name
          : "";
    return {
      ...row,
      source_name: source ?? "",
      item_count: items.length,
      curated_titles: items
        .sort((left, right) => Number(left.sort_order) - Number(right.sort_order))
        .map((item) => ({
          title_id: item.title_id,
          name: titleById.get(item.title_id)?.name ?? item.title_id,
        })),
    };
  });
}

export function decorateBanners(rows, { titles }) {
  const titleById = new Map((titles ?? []).map((row) => [row.id, row]));
  return rows.map((row) => ({
    ...row,
    title_name: titleById.get(row.title_id)?.name ?? "",
    title_slug: titleById.get(row.title_id)?.slug ?? "",
    effective_image_url: titleById.get(row.title_id)?.hero_url ?? "",
  }));
}