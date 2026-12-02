/**
 * The artwork a channel falls back to when no logo is uploaded: its initials on
 * a gradient derived from its name, so the same channel always gets the same
 * colours (no random per render, no hydration mismatch).
 */

export function channelInitials(name) {
  const words = String(name ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return "TV";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

/** A stable hue (0–359) for a channel name. */
export function channelHue(name) {
  let hash = 0;
  for (const char of String(name ?? "")) {
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 360;
  }
  return hash;
}

export function channelGradient(name) {
  const hue = channelHue(name);
  return `linear-gradient(140deg, hsl(${hue} 58% 32%) 0%, hsl(${(hue + 36) % 360} 52% 18%) 100%)`;
}

/** "Now: <programme> · 09:00 – 10:30", with the range left out until it is known. */
export function nowLabel(programme, range) {
  return range ? `${programme} · ${range}` : programme;
}