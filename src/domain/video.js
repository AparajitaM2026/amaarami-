/**
 * Stream URL rules, mirrored in the browser so a pasted link is refused before
 * it is sent. The backend validates the same way in videoRules.ts.
 */

const STREAM_PATTERN = /\.(m3u8|mp4)(\?.*)?$/i;

/** i18n key for a rejected link, or null when it is a usable stream. */
export function playbackRefErrorKey(value) {
  const ref = String(value ?? "").trim();
  if (!ref) return "catalogue.video.err_empty";
  if (!/^https?:\/\//i.test(ref)) return "catalogue.video.err_http";
  if (!STREAM_PATTERN.test(ref)) return "catalogue.video.err_not_stream";
  if (ref.length > 2000) return "catalogue.video.err_too_long";
  return null;
}

export default playbackRefErrorKey;