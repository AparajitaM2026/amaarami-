import { SELLS_PLANS } from "@/config/access";
import { t } from "@/i18n";

/** The ticket vocabulary, shared by the inbox, the detail page and the tab. */
export const TICKET_STATUSES = Object.freeze([
  "open",
  "pending_customer",
  "pending_internal",
  "resolved",
  "closed",
]);
export const TICKET_PRIORITIES = Object.freeze(["low", "normal", "high", "urgent"]);
export const TICKET_CATEGORIES = Object.freeze([
  ...(!SELLS_PLANS ? [] : ["billing"]),
  "playback",
  "account",
  "content",
  "technical",
  "other",
]);
export const DEFAULT_STATUS_FILTER = Object.freeze(["open", "pending_internal"]);

export const STATUS_VARIANT = Object.freeze({
  open: "warning",
  pending_customer: "info",
  pending_internal: "warning",
  resolved: "success",
  closed: "neutral",
});

export const PRIORITY_VARIANT = Object.freeze({
  low: "neutral",
  normal: "info",
  high: "warning",
  urgent: "danger",
});

export const statusLabel = (value) => t(`adminSupport.status.${value}`);
export const priorityLabel = (value) => t(`adminSupport.priority.${value}`);
export const categoryLabel = (value) => t(`adminSupport.category.${value}`);

export const statusOptions = () =>
  TICKET_STATUSES.map((value) => ({ value, label: statusLabel(value) }));
export const priorityOptions = () =>
  TICKET_PRIORITIES.map((value) => ({ value, label: priorityLabel(value) }));
export const categoryOptions = () =>
  TICKET_CATEGORIES.map((value) => ({ value, label: categoryLabel(value) }));

/** The status select writes a list: "unresolved" is the default pair. */
export function statusFilterOptions() {
  return [
    { value: "unresolved", label: t("adminSupport.filter.unresolved") },
    ...TICKET_STATUSES.map((value) => ({ value, label: statusLabel(value) })),
  ];
}

export function applyStatusKey(key) {
  return key === "unresolved" ? [...DEFAULT_STATUS_FILTER] : [key];
}

export function statusKeyOf(statuses) {
  if (!Array.isArray(statuses) || statuses.length !== 1) return "unresolved";
  return statuses[0];
}