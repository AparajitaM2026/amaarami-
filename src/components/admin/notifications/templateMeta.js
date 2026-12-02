import { brand } from "@/config/brand";

/** The placeholders the notification renderer knows (mirror of shared/notifications.ts). */
export const PLACEHOLDERS = Object.freeze([
  "customer_name",
  "plan_name",
  "amount",
  "period_end",
  "title_name",
  "ticket_number",
  "action_url",
  "brand_name",
  "support_url",
]);

const PLACEHOLDER_RE = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;

export function placeholdersIn(text) {
  const found = new Set();
  for (const match of String(text ?? "").matchAll(PLACEHOLDER_RE)) found.add(match[1]);
  return [...found];
}

/** Placeholders a template uses that the renderer would leave blank. */
export function unknownPlaceholders(draft) {
  const text = [draft?.email_subject, draft?.email_body, draft?.inapp_title, draft?.inapp_body]
    .filter(Boolean)
    .join("\n");
  return placeholdersIn(text).filter((key) => !PLACEHOLDERS.includes(key));
}

export function renderTemplate(text, data) {
  return String(text ?? "").replace(PLACEHOLDER_RE, (_, key) => (data[key] == null ? "" : String(data[key])));
}

/** Sample values for the live preview — never a real customer. */
export function sampleData() {
  const periodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  return {
    customer_name: "Sample Customer",
    plan_name: "Premium",
    amount: "₹999",
    period_end: periodEnd.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
    title_name: "Sample Title",
    ticket_number: "TKT-000001",
    action_url: "/account",
    brand_name: brand.app_name,
    support_url: "/help/contact",
  };
}

export function previewOf(draft) {
  const data = sampleData();
  return {
    email_subject: renderTemplate(draft?.email_subject, data),
    email_body: renderTemplate(draft?.email_body, data),
    inapp_title: renderTemplate(draft?.inapp_title, data),
    inapp_body: renderTemplate(draft?.inapp_body, data),
  };
}