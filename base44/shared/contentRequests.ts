/**
 * Title requests — duplicate detection by a normalised key, one vote per
 * account, and the monthly request limit.
 */
import { validation } from "./authz.ts";
import { num, nowIso, toMs } from "./billing.ts";

export const CONTENT_REQUEST_STATUSES = Object.freeze(["new", "under_review", "planned", "added", "declined"]);
export const CONTENT_REQUEST_TYPES = Object.freeze(["movie", "series", "unknown"]);
export const REQUESTS_PER_30_DAYS = 10;

const ARTICLES = new Set(["the", "a", "an", "le", "la", "les", "el", "los", "las"]);

/** "The Night Manager" → "night manager". */
export function normaliseTitleKey(text) {
  const words = String(text ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
  while (words.length > 1 && ARTICLES.has(words[0])) words.shift();
  return words.join(" ").slice(0, 160);
}

export function normalizeRequestInput(input) {
  const requestedTitle = String(input?.requested_title ?? "").trim();
  if (!requestedTitle) throw validation("Enter the title you are looking for.");
  if (requestedTitle.length > 160) throw validation("Titles are limited to 160 characters.");
  const contentType = CONTENT_REQUEST_TYPES.includes(String(input?.content_type))
    ? String(input.content_type)
    : "unknown";
  const year = Number(input?.year);
  const note = String(input?.note ?? "").trim();
  if (note.length > 300) throw validation("Notes are limited to 300 characters.");
  return {
    requested_title: requestedTitle,
    normalised_key: normaliseTitleKey(requestedTitle),
    content_type: contentType,
    year: Number.isFinite(year) && year > 1900 && year < 2200 ? year : null,
    note,
  };
}

/** True when the account has used up its requests for the last 30 days. */
export function overRequestLimit(rows, accountId, at = nowIso()) {
  const since = toMs(at) - 30 * 24 * 60 * 60 * 1000;
  const count = (rows ?? []).filter(
    (row) => row.requested_by_account_id === accountId && toMs(row.created_date) >= since,
  ).length;
  return count >= REQUESTS_PER_30_DAYS;
}

export function requestView(request, { voted = false, linkedTitle = null } = {}) {
  return {
    ...request,
    vote_count: num(request.vote_count),
    voted,
    linked_title_name: linkedTitle?.original_title ?? "",
    linked_title_slug: linkedTitle?.slug ?? "",
    linked_title_published: linkedTitle?.status === "published",
  };
}

export function createContentRequestRepository(base44) {
  const db = base44.asServiceRole.entities;
  return {
    listRequests: () => db.ContentRequest.list("-vote_count", 500),
    getRequest: (id) => (id ? db.ContentRequest.get(id).catch(() => null) : null),
    findRequestByKey: async (key) =>
      (await db.ContentRequest.filter({ normalised_key: key }, "-created_date", 1))[0] ?? null,
    createRequest: (data) => db.ContentRequest.create(data),
    updateRequest: (id, data) => db.ContentRequest.update(id, data),
    deleteRequest: (id) => db.ContentRequest.delete(id),
    listRequestsByAccount: (accountId) =>
      db.ContentRequest.filter({ requested_by_account_id: accountId }, "-created_date", 100),
    listVotesByRequest: (requestId) =>
      db.ContentRequestVote.filter({ content_request_id: requestId }, "-created_date", 500),
    findVote: async (requestId, accountId) =>
      (await db.ContentRequestVote.filter({ content_request_id: requestId, account_id: accountId }, "-created_date", 1))[0] ??
      null,
    createVote: (data) => db.ContentRequestVote.create(data),
    updateVote: (id, data) => db.ContentRequestVote.update(id, data),
    deleteVote: (id) => db.ContentRequestVote.delete(id),
    getTitle: (id) => (id ? db.Title.get(id).catch(() => null) : null),
    createAudit: (entry) => db.AuditLog.create(entry),
  };
}

export default createContentRequestRepository;