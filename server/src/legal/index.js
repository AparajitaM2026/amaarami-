import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

/**
 * The published AmaarAmi legal documents (v1.0, effective 3 Dec 2026).
 * Each Markdown file starts with "# Title"; the rest is the body.
 * These seed the admin store; admins can edit and republish from there.
 */
const DIR = path.dirname(fileURLToPath(import.meta.url));
const ORDER = ["terms", "billing", "refund", "privacy", "cookies", "advertising", "content", "copyright", "grievance"];
const VERSION = "1.0";
const PUBLISHED_AT = "2026-12-03T00:00:00.000Z";

export function defaultLegalDocuments() {
  return ORDER.map((docType) => {
    const raw = fs.readFileSync(path.join(DIR, `${docType}.md`), "utf8").replace(/\r\n/g, "\n");
    const title = raw.match(/^# (.+)$/m)?.[1]?.trim() ?? docType;
    return {
      id: `leg_${docType}`,
      doc_type: docType,
      market: "GLOBAL",
      language_code: "en",
      version: VERSION,
      title,
      body: raw.replace(/^# .+\n+/, ""),
      is_published: true,
      published_at: PUBLISHED_AT,
    };
  });
}
