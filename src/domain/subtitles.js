/**
 * Subtitle helpers. Browsers can only display WebVTT, so an .srt file is
 * converted here before it is uploaded.
 */

/** SRT → WebVTT: header, and "00:00:01,000" → "00:00:01.000". */
export function srtToVtt(text) {
  const body = String(text ?? "")
    .replace(/\r+/g, "")
    .replace(/^\uFEFF/, "")
    .replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2");
  return `WEBVTT\n\n${body.trim()}\n`;
}

export function isVtt(text) {
  return /^WEBVTT/.test(String(text ?? "").trimStart());
}

/** Reads a subtitle file and returns WebVTT text. */
export async function readSubtitleFile(file) {
  const raw = await file.text();
  const isSrt = /\.srt$/i.test(file.name ?? "");
  if (isVtt(raw)) return raw;
  if (isSrt || /-->/.test(raw)) return srtToVtt(raw);
  throw new Error("That file is not an .srt or .vtt subtitle.");
}