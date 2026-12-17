/** The localization in the reader's language, else English, else the first one. */
export function pickLoc(locs, lang = "en") {
  if (!Array.isArray(locs) || locs.length === 0) return null;
  const code = String(lang || "en").toLowerCase().split("-")[0];
  return (
    locs.find((l) => l.language_code === code) ||
    locs.find((l) => l.language_code === "en") ||
    locs[0]
  );
}
