/**
 * Translation management — portable.
 *
 * The rules the admin Translations page and the draft generator both obey:
 * which languages read right-to-left, what a valid key looks like, that a
 * translation keeps every {{placeholder}} and HTML tag of its English source,
 * and how a batch is asked of the model. No Base44 import: the Node.js API
 * reuses this file untouched.
 */

export const RTL_LANGUAGES = Object.freeze(["ar", "he", "ur", "fa"]);

/** How a language is named in a prompt, in its own script. */
export const LANGUAGE_NAMES = Object.freeze({
  en: "English",
  ar: "Arabic (العربية)",
  hi: "Hindi (हिन्दी)",
  bn: "Bengali (বাংলা)",
});

export function languageName(code) {
  return LANGUAGE_NAMES[String(code ?? "").toLowerCase()] ?? String(code ?? "");
}

export function directionOf(code) {
  return RTL_LANGUAGES.includes(String(code ?? "").toLowerCase()) ? "rtl" : "ltr";
}

/** A dotted dictionary key, e.g. account.tabs.billing. */
export const KEY_PATTERN = /^[A-Za-z0-9_-]{1,60}(?:\.[A-Za-z0-9_-]{1,60})+$/;

const PLURAL_HEAD_RE = /^\{\s*([a-zA-Z0-9_]+)\s*,\s*plural\s*,/;
// Both spellings are in use: {{name}} in notification templates, {name} in the
// interface dictionary. A plural block's inner braces are masked out first.
const PLACEHOLDER_RE = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}|\{\s*([a-zA-Z0-9_]+)\s*\}/g;
const TAG_RE = /<\/?([a-zA-Z][a-zA-Z0-9]*)[^>]*>/g;

function maskPluralBlocks(text) {
  let output = "";
  let index = 0;
  while (index < text.length) {
    const head = PLURAL_HEAD_RE.exec(text.slice(index));
    if (!head) {
      output += text[index];
      index += 1;
      continue;
    }
    let depth = 0;
    let cursor = index;
    for (; cursor < text.length; cursor += 1) {
      if (text[cursor] === "{") depth += 1;
      else if (text[cursor] === "}") {
        depth -= 1;
        if (depth === 0) {
          cursor += 1;
          break;
        }
      }
    }
    output += " ".repeat(cursor - index);
    index = cursor;
  }
  return output;
}

/** Every placeholder of a string, in either spelling, ignoring plural syntax. */
export function placeholdersIn(text) {
  const source = maskPluralBlocks(String(text ?? ""));
  const names = [...source.matchAll(PLACEHOLDER_RE)]
    .map((match) => match[1] ?? match[2])
    .filter(Boolean);
  return [...new Set(names)].sort();
}

export function hasPluralBlock(text) {
  return PLURAL_HEAD_RE.test(String(text ?? ""));
}

export function tagsIn(text) {
  return [...new Set([...String(text ?? "").matchAll(TAG_RE)].map((match) => match[1].toLowerCase()))].sort();
}

/** "a, b, c" of the differences between two lists, for a readable error. */
function difference(left, right) {
  return left.filter((item) => !right.includes(item));
}

/**
 * Why a translation cannot be accepted, or "" when it can:
 * the placeholders and tags of the English source must survive.
 */
export function translationProblem(source, value) {
  const text = String(value ?? "");
  if (!text.trim()) return "The translation is empty.";
  const missingPlaceholders = difference(placeholdersIn(source), placeholdersIn(text));
  if (missingPlaceholders.length) return `Missing placeholder {{${missingPlaceholders[0]}}}`;
  const extraPlaceholders = difference(placeholdersIn(text), placeholdersIn(source));
  if (extraPlaceholders.length) return `Unknown placeholder {{${extraPlaceholders[0]}}}`;
  if (hasPluralBlock(source) && !hasPluralBlock(text)) return "Missing plural block";
  const missingTags = difference(tagsIn(source), tagsIn(text));
  if (missingTags.length) return `Missing HTML tag <${missingTags[0]}>`;
  return "";
}

/** Object { key: text } or array [{key, value}] → a de-duplicated array. */
export function normalizeEntryList(input) {
  const pairs = Array.isArray(input)
    ? input.map((row) => [String(row?.key ?? ""), String(row?.value ?? row?.text ?? "")])
    : Object.entries(input ?? {}).map(([key, value]) => [String(key), String(value ?? "")]);
  const seen = new Map();
  for (const [key, value] of pairs) {
    if (!key.trim()) continue;
    seen.set(key.trim(), value);
  }
  return [...seen].map(([key, value]) => ({ key, value }));
}

/**
 * Validate an import (or an editor save) against the English source.
 * → { valid: [{key, value}], invalid: [{key, reason}] }
 */
export function validateEntries({ entries, sources = {} }) {
  const valid = [];
  const invalid = [];
  for (const { key, value } of normalizeEntryList(entries)) {
    if (!KEY_PATTERN.test(key)) {
      invalid.push({ key, reason: "Not a valid dictionary key." });
      continue;
    }
    const source = sources[key];
    if (source === undefined) {
      invalid.push({ key, reason: "This key is not in the English dictionary." });
      continue;
    }
    const problem = translationProblem(source, value);
    if (problem) {
      invalid.push({ key, reason: problem });
      continue;
    }
    valid.push({ key, value });
  }
  return { valid, invalid };
}

/**
 * The prompt for one batch. Keys are passed verbatim; the model answers with a
 * JSON object so no parsing of prose is needed.
 */
export function promptForBatch({ language, entries, brandName = "" }) {
  const name = languageName(language);
  const direction = directionOf(language) === "rtl" ? "right-to-left" : "left-to-right";
  const source = {};
  for (const entry of entries) source[entry.key] = entry.source;
  return [
    `You are translating the interface of a subscription streaming service into ${name}.`,
    `The target language is written ${direction}.`,
    "",
    "Answer with a JSON object and nothing else: the same keys you were given, each mapped to",
    'its translation, for example {"home.title": "..."}',
    "",
    "Rules:",
    "- Keys are identifiers: copy every key exactly as written, never translate or renumber one.",
    "- Translate only the values, and return one entry for every key, with no extra keys.",
    "- Keep every placeholder exactly as written, in either spelling: {name} and {{name}}.",
    "- Keep plural blocks exactly as written: {count, plural, one {...} other {...}} —",
    "  translate only the words inside each branch, and use the categories your language needs.",
    "- Keep every HTML tag and attribute exactly as written.",
    brandName ? `- Never translate the product name "${brandName}".` : "",
    "- Keep numbers, prices, e-mail addresses and URLs unchanged, with Western digits 0-9.",
    "- Match the tone of a polished product interface: short, natural, no explanations.",
    "- Never leave a value empty; if a string is a single word like a brand, repeat it.",
    "",
    "Strings to translate (JSON):",
    JSON.stringify(source, null, 2),
  ]
    .filter(Boolean)
    .join("\n");
}

/** Model output → JSON value; tolerant of a fenced or prose-wrapped answer. */
function parseJsonish(input) {
  if (typeof input !== "string") return input;
  const text = input.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  for (const candidate of [text, text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)]) {
    if (!candidate) continue;
    try {
      return JSON.parse(candidate);
    } catch {
      // try the next shape
    }
  }
  return null;
}

/** Whatever the model returned → { key: text }, tolerant of bare or wrapped objects. */
export function translationsFromModel(result) {
  const parsed = parseJsonish(result);
  const source = parseJsonish(parsed?.translations ?? parsed?.data ?? parsed) ?? {};
  const output = {};
  if (Array.isArray(source)) {
    for (const row of source) {
      const key = String(row?.key ?? "").trim();
      const value = row?.value ?? row?.text ?? "";
      if (key && typeof value === "string" && value.trim()) output[key] = value;
    }
    return output;
  }
  for (const [rawKey, value] of Object.entries(source ?? {})) {
    const key = String(rawKey).trim();
    if (key && typeof value === "string" && value.trim()) output[key] = value;
  }
  return output;
}

/** A short, log-safe glimpse at what the model actually answered. */
export function rawAnswerExcerpt(result) {
  try {
    const text = typeof result === "string" ? result : JSON.stringify(result);
    return String(text ?? "").slice(0, 800);
  } catch {
    return String(result).slice(0, 800);
  }
}

/** Completeness of one language: reviewed, draft and missing counts. */
export function completeness(rows, englishKeys) {
  const byKey = new Map(rows.map((row) => [row.key, row]));
  let reviewed = 0;
  let draft = 0;
  let missing = 0;
  for (const key of englishKeys) {
    const row = byKey.get(key);
    if (!row || !String(row.value ?? "").trim()) missing += 1;
    else if (row.status === "reviewed") reviewed += 1;
    else draft += 1;
  }
  const total = englishKeys.length || 1;
  return {
    total: englishKeys.length,
    reviewed,
    draft,
    missing,
    percent: Math.round((reviewed / total) * 100),
    covered: Math.round(((reviewed + draft) / total) * 100),
  };
}

export default validateEntries;