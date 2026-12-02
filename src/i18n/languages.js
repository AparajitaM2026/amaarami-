/**
 * Subscriber interface languages.
 *
 * The list an app actually offers comes from SystemSetting "ui_languages"
 * (a comma separated list of codes, or an array). This file only knows what
 * each code means: its own-script label, its direction and the web font its
 * glyphs need. English is the source language and always the fallback.
 */
export const FALLBACK_LANGUAGE = "en";

/** What a fresh installation offers when the setting is missing. */
export const DEFAULT_UI_LANGUAGES = Object.freeze(["en", "ar", "hi", "bn"]);

const FONTS = {
  ar: { family: '"Noto Sans Arabic"', query: "family=Noto+Sans+Arabic:wght@400;500;600;700" },
  hi: { family: '"Noto Sans Devanagari"', query: "family=Noto+Sans+Devanagari:wght@400;500;600;700" },
  bn: { family: '"Noto Sans Bengali"', query: "family=Noto+Sans+Bengali:wght@400;500;600;700" },
};

/** Every language the app can render; `label` is always written in its own script. */
export const LANGUAGES = Object.freeze([
  { code: "en", label: "English", dir: "ltr", font: null },
  { code: "ar", label: "العربية", dir: "rtl", font: FONTS.ar },
  { code: "hi", label: "हिन्दी", dir: "ltr", font: FONTS.hi },
  { code: "bn", label: "বাংলা", dir: "ltr", font: FONTS.bn },
]);

const BY_CODE = new Map(LANGUAGES.map((language) => [language.code, language]));

export function languageMeta(code) {
  return BY_CODE.get(String(code ?? "").toLowerCase()) ?? BY_CODE.get(FALLBACK_LANGUAGE);
}

export function isKnownLanguage(code) {
  return BY_CODE.has(String(code ?? "").toLowerCase());
}

export function isRtl(code) {
  return languageMeta(code).dir === "rtl";
}

export function languageDirection(code) {
  return isRtl(code) ? "rtl" : "ltr";
}

/**
 * The languages this app offers, in the order the setting lists them.
 * Unknown codes are dropped; an empty or broken setting falls back to the
 * shipped default, and English is always first so the source is selectable.
 */
export function supportedLanguages(value) {
  const raw = Array.isArray(value) ? value : String(value ?? "").split(",");
  const codes = raw.map((item) => String(item).trim().toLowerCase()).filter(isKnownLanguage);
  const ordered = [...new Set(codes)];
  const list = ordered.length ? ordered : [...DEFAULT_UI_LANGUAGES];
  return list
    .sort((left, right) => (left === FALLBACK_LANGUAGE ? -1 : right === FALLBACK_LANGUAGE ? 1 : 0))
    .map(languageMeta);
}

/** The Google Fonts stylesheet a language needs, or "" for Latin-only text. */
export function fontHref(code) {
  const { font } = languageMeta(code);
  return font ? `https://fonts.googleapis.com/css2?${font.query}&display=swap` : "";
}

/**
 * The body/heading font stack for a language. Arabic and the Indic scripts get
 * their own face first and keep the Latin stacks behind it, so mixed text
 * (a title, a number, the wordmark) still renders correctly.
 */
export function fontStack(code, latin) {
  const { font } = languageMeta(code);
  if (!font) return latin;
  return `${font.family}, ${latin}`;
}

/** Best-effort match of the browser's own preference to a supported language. */
export function browserLanguage(supported = DEFAULT_UI_LANGUAGES) {
  if (typeof navigator === "undefined") return "";
  const candidates = [...(navigator.languages ?? []), navigator.language].filter(Boolean);
  for (const candidate of candidates) {
    const base = String(candidate).toLowerCase().split("-")[0];
    if (supported.includes(base)) return base;
  }
  return "";
}

export default LANGUAGES;