import enBase from "@/i18n/en.json";
import enAdmin from "@/i18n/en.admin.json";
import enLive from "@/i18n/en.live.json";
import enShorts from "@/i18n/en.shorts.json";
import { DIRECTIONS } from "@/domain/enums";
import { FALLBACK_LANGUAGE, isRtl } from "@/i18n/languages";

/** Merge a later dictionary over a base one, two levels deep. */
function merge(base, extra) {
  const merged = { ...base };
  for (const [key, value] of Object.entries(extra ?? {})) {
    const current = merged[key];
    merged[key] =
      current && typeof current === "object" && value && typeof value === "object"
        ? merge(current, value)
        : value;
  }
  return merged;
}

const en = merge(merge(merge(enBase, enAdmin), enLive), enShorts);

/**
 * Translation helper.
 *
 * English is the source, shipped in en.json and always available. Every other
 * language is a flat `key → text` bundle fetched from the backend
 * (i18n_bundle) and registered here with setBundle(). Resolution is per key:
 * the active language first, English second — a key that exists in neither is
 * rendered as readable words, never as a dotted path.
 */
const bundles = new Map();
const bundleVersions = new Map();

let currentLanguage = FALLBACK_LANGUAGE;

export function setLanguage(language) {
  currentLanguage = language || FALLBACK_LANGUAGE;
  return currentLanguage;
}

export function getLanguage() {
  return currentLanguage;
}

export function getDirection() {
  return isRtl(currentLanguage) ? DIRECTIONS.rtl : DIRECTIONS.ltr;
}

/** Register a fetched bundle. Only non-empty strings count as translated. */
export function setBundle(language, entries = {}, version = "") {
  const map = new Map();
  for (const [key, value] of Object.entries(entries ?? {})) {
    if (typeof value === "string" && value.trim()) map.set(key, value);
  }
  bundles.set(language, map);
  bundleVersions.set(language, version);
  return map.size;
}

export function hasBundle(language = currentLanguage) {
  return bundles.has(language);
}

export function bundleVersion(language = currentLanguage) {
  return bundleVersions.get(language) ?? "";
}

export function getDictionary(language = currentLanguage) {
  const bundle = bundles.get(language);
  return bundle ? Object.fromEntries(bundle) : en;
}

function resolve(dictionary, key) {
  return String(key)
    .split(".")
    .reduce((node, part) => (node == null ? undefined : node[part]), dictionary);
}

/* --------------------------------- plurals -------------------------------- */

/**
 * Plural blocks: "{count, plural, one {rating} other {ratings}}" — and the full
 * CLDR set (zero / one / two / few / many / other, plus an exact "=0"). The
 * category is chosen by Intl.PluralRules for the active language, so Arabic
 * gets its six forms and Hindi/Bengali their two, instead of an English guess.
 * "#" inside a branch is replaced with the number.
 */
function pluralCategory(count, locale) {
  const value = Number(count);
  if (!Number.isFinite(value)) return "other";
  try {
    return new Intl.PluralRules(locale || FALLBACK_LANGUAGE).select(value);
  } catch {
    return value === 1 ? "one" : "other";
  }
}

/** Locate every `{name, plural, …}` block, honouring nested braces. */
function pluralBlocks(text) {
  const blocks = [];
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] !== "{") continue;
    const head = /^\{(\w+),\s*plural,\s*/.exec(text.slice(index));
    if (!head) continue;
    const bodyStart = index + head[0].length;
    let depth = 1;
    let cursor = bodyStart;
    for (; cursor < text.length; cursor += 1) {
      if (text[cursor] === "{") depth += 1;
      else if (text[cursor] === "}") {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    if (depth !== 0) continue;
    blocks.push({
      start: index,
      end: cursor + 1,
      name: head[1],
      body: text.slice(bodyStart, cursor),
    });
    index = cursor;
  }
  return blocks;
}

/** "one {rating} other {ratings}" → { one: "rating", other: "ratings" }. */
function pluralOptions(body) {
  const options = {};
  const marker = /(=?\d+|[a-z]+)\s*\{/gi;
  let match = marker.exec(body);
  while (match) {
    const key = match[1].toLowerCase();
    let depth = 1;
    let cursor = marker.lastIndex;
    for (; cursor < body.length; cursor += 1) {
      if (body[cursor] === "{") depth += 1;
      else if (body[cursor] === "}") {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    options[key] = body.slice(marker.lastIndex, cursor);
    marker.lastIndex = cursor + 1;
    match = marker.exec(body);
  }
  return options;
}

function pickPlural(options, count, locale) {
  const exact = options[`=${Number(count)}`];
  if (exact !== undefined) return exact;
  const category = pluralCategory(count, locale);
  if (options[category] !== undefined) return options[category];
  if (options.other !== undefined) return options.other;
  if (options.one !== undefined) return options.one;
  return Object.values(options)[0] ?? "";
}

export function expandPlurals(text, params, locale = currentLanguage) {
  const blocks = pluralBlocks(text);
  if (!blocks.length) return text;
  let output = text;
  for (const block of [...blocks].reverse()) {
    const count = params?.[block.name];
    const chosen = pickPlural(pluralOptions(block.body), count, locale);
    const rendered = chosen.replace(/#/g, String(count ?? ""));
    output = `${output.slice(0, block.start)}${rendered}${output.slice(block.end)}`;
  }
  return output;
}

/* -------------------------------- resolving ------------------------------- */

/** A value for the active language: bundle first, English second. */
function lookup(key) {
  const bundle = bundles.get(currentLanguage);
  const remote = bundle?.get(key);
  if (typeof remote === "string") return remote;
  return resolve(en, key);
}

/** A missing key still renders readable words, never a dotted path. */
function readableKey(key) {
  const last = String(key).split(".").pop() || String(key);
  const words = last
    .replace(/[_-]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : String(key);
}

export function t(key, params) {
  const text = lookup(key);
  if (typeof text !== "string") return readableKey(key);
  const expanded = params ? expandPlurals(text, params, currentLanguage) : text;
  if (!params) return expanded;
  return expanded.replace(/\{(\w+)\}/g, (match, name) =>
    params[name] === undefined ? match : String(params[name]),
  );
}

/** The locale every Intl formatter should use: the active UI language. */
export function currentLocale() {
  return currentLanguage;
}

export default t;