import enBase from "@/i18n/en.json";
import enAdmin from "@/i18n/en.admin.json";
import enLive from "@/i18n/en.live.json";
import enShorts from "@/i18n/en.shorts.json";

/**
 * The English source dictionary as a flat `key → text` map.
 *
 * Every bundle the app ships is merged here explicitly — the base dictionary
 * plus the admin, Live TV and Shorts modules — so the Translations page and the
 * draft generator list every key the interface can ask for, whether it lives in
 * en.json or in one of the feature bundles. Admin-only keys are skipped: the
 * admin panel stays English.
 */
const ADMIN_PREFIXES = ["admin", "adminSupport", "adminNotif", "adminReq", "adminI18n", "dev"];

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

export const ENGLISH_DICTIONARY = merge(merge(merge(enBase, enAdmin), enLive), enShorts);

function flatten(node, prefix = "", output = {}) {
  for (const [name, value] of Object.entries(node ?? {})) {
    const key = prefix ? `${prefix}.${name}` : name;
    if (value && typeof value === "object") flatten(value, key, output);
    else if (typeof value === "string" && value.trim()) output[key] = value;
  }
  return output;
}

let cached = null;

export function englishSource() {
  if (cached) return cached;
  const all = flatten(ENGLISH_DICTIONARY);
  const source = {};
  for (const [key, value] of Object.entries(all)) {
    const root = key.split(".")[0];
    if (ADMIN_PREFIXES.includes(root)) continue;
    source[key] = value;
  }
  cached = source;
  return source;
}

export const ENGLISH_KEYS = Object.freeze(Object.keys(englishSource()));
export const ENGLISH_COUNT = ENGLISH_KEYS.length;

export default englishSource;