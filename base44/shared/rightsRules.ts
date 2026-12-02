/**
 * Rights and availability rules — portable. No Base44 import.
 *
 * isTitleAvailable is the single rule every subscriber surface will use from
 * Prompt 6: publishing state, territory, an active licence window and the plan
 * tier must all pass before a title can be shown.
 */

import { validation } from "./authz.ts";

export const LICENSOR_STATUSES = Object.freeze(["active", "inactive"]);
export const ROYALTY_MODELS = Object.freeze(["flat_fee", "revenue_share", "minimum_guarantee"]);
export const LICENCE_WINDOW_STATES = Object.freeze(["active", "upcoming", "expired"]);

export const EXPIRY_BUCKETS = Object.freeze([30, 7, 1]);
export const EXPIRING_SOON_DAYS = 30;

const HAS_ZONE = /(?:z|[+-]\d{2}:?\d{2})$/i;

/** Milliseconds for an ISO value; a timestamp with no zone is UTC. */
export function toMs(value) {
  if (typeof value !== "string" || !value.trim()) return Number.NaN;
  const trimmed = value.trim();
  const withT = trimmed.includes("T") ? trimmed : trimmed.replace(" ", "T");
  return Date.parse(HAS_ZONE.test(withT) ? withT : `${withT}Z`);
}

export function normalizeTerritories(list) {
  const codes = (Array.isArray(list) ? list : [])
    .map((code) => String(code ?? "").trim().toUpperCase())
    .filter((code) => /^[A-Z]{2}$/.test(code));
  return [...new Set(codes)].sort();
}

export function normalizePlanTiers(list) {
  const tiers = (Array.isArray(list) ? list : [])
    .map((tier) => Number(tier))
    .filter((tier) => Number.isFinite(tier) && tier >= 1)
    .map((tier) => Math.round(tier));
  return [...new Set(tiers)].sort((left, right) => left - right);
}

/** Where a window sits relative to now. */
export function windowState(window, now = new Date().toISOString()) {
  const at = toMs(now);
  const start = toMs(window?.start_at);
  const end = toMs(window?.end_at);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return "expired";
  if (at < start) return "upcoming";
  if (at >= end) return "expired";
  return "active";
}

/** Whole days until the window ends (negative once it has). */
export function daysUntilEnd(window, now = new Date().toISOString()) {
  const end = toMs(window?.end_at);
  const at = toMs(now);
  if (!Number.isFinite(end) || !Number.isFinite(at)) return Number.NaN;
  return Math.ceil((end - at) / (24 * 60 * 60 * 1000));
}

/** Empty territory list means worldwide. */
export function windowCoversCountry(window, country) {
  const code = String(country ?? "").trim().toUpperCase();
  const list = normalizeTerritories(window?.territories);
  if (!list.length) return true;
  if (!code) return false;
  return list.includes(code);
}

/** Empty plan list means every plan. */
export function windowAllowsPlan(window, planTier) {
  const tiers = normalizePlanTiers(window?.allowed_plan_tiers);
  if (!tiers.length) return true;
  const tier = Number(planTier);
  return Number.isFinite(tier) && tiers.includes(Math.round(tier));
}

export function windowIsActive(window, at) {
  const start = toMs(window?.start_at);
  const end = toMs(window?.end_at);
  return Number.isFinite(start) && Number.isFinite(end) && start <= at && at < end;
}

/** The title's own territory list decides the country first. */
export function titleTerritoryAllows(mode, territories, country) {
  const code = String(country ?? "").trim().toUpperCase();
  const list = normalizeTerritories(territories);
  if (mode === "block") return !code || !list.includes(code);
  return list.length === 0 || (Boolean(code) && list.includes(code));
}

/**
 * isTitleAvailable(title, licenceWindows, country, planTier, now)
 * → { available, reasons: ["plan_not_in_window", …] }
 */
export function isTitleAvailable(title, licenceWindows, country, planTier, now) {
  const at = Number.isFinite(toMs(String(now ?? ""))) ? toMs(String(now)) : Date.now();
  const reasons = [];

  if (title?.status !== "published") reasons.push("status_not_published");

  const publishAt = toMs(title?.publish_at);
  if (Number.isFinite(publishAt) && publishAt > at) reasons.push("not_yet_published");
  const unpublishAt = toMs(title?.unpublish_at);
  if (Number.isFinite(unpublishAt) && unpublishAt <= at) reasons.push("unpublished");

  if (!titleTerritoryAllows(title?.territory_mode, title?.territories, country)) {
    reasons.push("territory_not_allowed");
  }

  const tier = Number(planTier);
  const minTier = Number(title?.min_plan_tier ?? 1);
  if (Number.isFinite(tier) && Number.isFinite(minTier) && tier < minTier) {
    reasons.push("plan_tier_too_low");
  }

  const inCountry = (Array.isArray(licenceWindows) ? licenceWindows : []).filter(
    (row) => windowIsActive(row, at) && windowCoversCountry(row, country),
  );
  if (!inCountry.length) {
    reasons.push("no_active_window");
  } else if (!inCountry.some((row) => windowAllowsPlan(row, tier))) {
    reasons.push("plan_not_in_window");
  }

  return { available: reasons.length === 0, reasons };
}

/** An episode also needs its own status and release date. */
export function isEpisodeAvailable(episode, now) {
  const at = Number.isFinite(toMs(String(now ?? ""))) ? toMs(String(now)) : Date.now();
  const reasons = [];
  if (episode?.status !== "published") reasons.push("episode_status_not_published");
  const releaseAt = toMs(episode?.release_at);
  if (Number.isFinite(releaseAt) && releaseAt > at) reasons.push("episode_not_released");
  return { available: reasons.length === 0, reasons };
}

/** True when any window is active at the given instant. */
export function hasWindowCovering(windows, at) {
  return (Array.isArray(windows) ? windows : []).some((row) => windowIsActive(row, at));
}

/** Windows ending within `days` that have not ended yet. */
export function expiringWithin(windows, days, now = new Date().toISOString()) {
  const at = toMs(now);
  const limit = at + days * 24 * 60 * 60 * 1000;
  return (Array.isArray(windows) ? windows : []).filter((row) => {
    const end = toMs(row?.end_at);
    const start = toMs(row?.start_at);
    return Number.isFinite(end) && Number.isFinite(start) && start <= at && end > at && end <= limit;
  });
}

/**
 * Two exclusive windows overlapping for the same title in the same country is a
 * warning, never a block.
 */
export function exclusiveOverlaps(existing, candidate) {
  if (candidate?.is_exclusive !== true) return [];
  const start = toMs(candidate.start_at);
  const end = toMs(candidate.end_at);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return [];
  const candidateTerritories = normalizeTerritories(candidate.territories);
  return (Array.isArray(existing) ? existing : []).filter((row) => {
    if (row.id === candidate.id) return false;
    if (row.title_id !== candidate.title_id) return false;
    const otherStart = toMs(row.start_at);
    const otherEnd = toMs(row.end_at);
    if (!Number.isFinite(otherStart) || !Number.isFinite(otherEnd)) return false;
    if (!(start < otherEnd && otherStart < end)) return false;
    const otherTerritories = normalizeTerritories(row.territories);
    if (!candidateTerritories.length || !otherTerritories.length) return true;
    return candidateTerritories.some((code) => otherTerritories.includes(code));
  });
}

/** Published titles with no window active right now, anywhere. */
export function unlicensedPublished(titles, windows, now = new Date().toISOString()) {
  const at = toMs(now);
  const activeByTitle = new Set(
    (Array.isArray(windows) ? windows : [])
      .filter((row) => windowIsActive(row, at))
      .map((row) => row.title_id),
  );
  return (Array.isArray(titles) ? titles : []).filter(
    (title) => title.status === "published" && !activeByTitle.has(title.id),
  );
}

/** Validates a licensor record. */
export function normalizeLicensorInput(input) {
  const name = String(input?.name ?? "").trim();
  if (!name) throw validation("A licensor name is required.");
  if (name.length > 160) throw validation("Licensor names are limited to 160 characters.");
  const country = String(input?.country ?? "").trim().toUpperCase();
  if (country && !/^[A-Z]{2}$/.test(country)) throw validation("Choose a valid country for the licensor.");
  const royalty_model = ROYALTY_MODELS.includes(String(input?.royalty_model))
    ? String(input.royalty_model)
    : "flat_fee";
  const rate = input?.royalty_rate_bps;
  const royalty_rate_bps =
    rate === null || rate === undefined || rate === ""
      ? 0
      : Number.parseInt(String(rate), 10);
  if (!Number.isFinite(royalty_rate_bps) || royalty_rate_bps < 0 || royalty_rate_bps > 10000) {
    throw validation("The royalty rate must be between 0 and 10000 basis points.");
  }
  return {
    name,
    contact_name: String(input?.contact_name ?? "").trim().slice(0, 120),
    contact_email: String(input?.contact_email ?? "").trim().slice(0, 200),
    country,
    contract_ref: String(input?.contract_ref ?? "").trim().slice(0, 120),
    royalty_model,
    royalty_rate_bps,
    status: LICENSOR_STATUSES.includes(String(input?.status)) ? String(input.status) : "active",
  };
}

/** Validates a licence window; start must be before end. */
export function normalizeLicenceWindowInput(input) {
  const title_id = String(input?.title_id ?? "").trim();
  if (!title_id) throw validation("A licence window needs a title.");
  const start = toMs(String(input?.start_at ?? ""));
  const end = toMs(String(input?.end_at ?? ""));
  if (!Number.isFinite(start)) throw validation("Enter a valid start date.");
  if (!Number.isFinite(end)) throw validation("Enter a valid end date.");
  if (end <= start) throw validation("The end date must be after the start date.");
  return {
    title_id,
    licensor_id: String(input?.licensor_id ?? "").trim(),
    start_at: new Date(start).toISOString(),
    end_at: new Date(end).toISOString(),
    territories: normalizeTerritories(input?.territories),
    is_exclusive: input?.is_exclusive === true,
    allowed_plan_tiers: normalizePlanTiers(input?.allowed_plan_tiers),
    notes: String(input?.notes ?? "").trim().slice(0, 1000),
  };
}

export default isTitleAvailable;