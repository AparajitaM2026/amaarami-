import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

/**
 * The published AmaarAmi legal documents.
 * Each Markdown file starts with "# Title"; the rest is the body.
 * These seed the admin store; admins can edit and republish from there.
 */
const DIR = path.dirname(fileURLToPath(import.meta.url));
const ORDER = ["terms", "billing", "refund", "privacy", "cookies", "advertising", "content", "copyright", "grievance"];
const FIRST = { version: "1.0", published_at: "2026-12-03T00:00:00.000Z" };

// Version 1.1 (18 Dec 2026): describes the Google AdSense display ads, the one-time
// Razorpay and Stripe payments, and fills the blanks.
// Each value lists the SHA-256 of earlier bodies it replaces (1.0, and earlier 1.1 drafts):
// only a copy nobody edited is replaced.
const UPDATE = { version: "1.1", published_at: "2026-12-18T00:00:00.000Z" };
const REPLACES = {
  billing: ["6d88338dd39fe43f1db095c4a0d455beeca58879b546d908910bddcf3a65a78f"],
  refund: ["7255a4af3cada8b498f21e5fee7d388daec8583972f65dc1f6820c320991b803"],
  terms: ["b31f30940a174f87edc1fbf2ae3ecdf6a0deded720449829dc619e84b029b69e", "347c8c975b09273156305fac868c5e8a2e1208377e3c5aed119921b729d1ac06"],
  privacy: ["f511d6de1c0b5782e1b8b9c2e393a5e0655823e753a9ab81f9c44c9d1d0f78d6", "1535b07d3cdff32160f7c74e3108a184b68fcc708716a97f7810e4ba359aa02f", "41b77e4110aee88abe91cab4252d91b9a68edf5dc153103844b0edc5f083cef5"],
  cookies: ["7c13489326602082b335dbc7237f8c9f16c43d227008c687f244ee94e81577f6"],
  advertising: ["19fbe9c0d404594d125ea44d27d60befd9229c1c9e6aa9706b740fac4f4f0367", "fb2f6c46622f4173ecb7a050711dbd4fa5d53dbdad1ac16790d73683419275f2"],
  copyright: ["66ed6862e90e569ecbffb0ab260459fdfcd1a109d8b4e7f338751116e5dc3905"],
  grievance: ["748fb0c63bcf3d8606a6fb7aed968a42c67e577e6bc3bfa87410d439fa0204c3", "e873b688d4b49d9097b8a06b4bf6106b19e890f50ae4b36b1690bd18c779614d"],
};

const fingerprint = (body) =>
  crypto
    .createHash("sha256")
    .update(String(body || "").replace(/\r\n/g, "\n"))
    .digest("hex");

export function defaultLegalDocuments() {
  return ORDER.map((docType) => {
    const raw = fs.readFileSync(path.join(DIR, `${docType}.md`), "utf8").replace(/\r\n/g, "\n");
    const title = raw.match(/^# (.+)$/m)?.[1]?.trim() ?? docType;
    return {
      id: `leg_${docType}`,
      doc_type: docType,
      market: "GLOBAL",
      language_code: "en",
      ...(REPLACES[docType] ? UPDATE : FIRST),
      title,
      body: raw.replace(/^# .+\n+/, ""),
      is_published: true,
    };
  });
}

/** Brings stored documents that nobody edited up to the current text. True when something changed. */
export function upgradeLegalDocuments(data) {
  const rows = data.legal_documents;
  if (!Array.isArray(rows)) return false;
  let changed = false;
  for (const doc of defaultLegalDocuments()) {
    const old = REPLACES[doc.doc_type];
    const at = rows.findIndex((row) => row.id === doc.id);
    if (!old || at < 0 || !old.includes(fingerprint(rows[at].body))) continue;
    rows[at] = { ...rows[at], ...doc, updated_at: new Date().toISOString() };
    changed = true;
  }
  return changed;
}
