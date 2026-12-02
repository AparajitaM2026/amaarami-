/**
 * Video rules — portable. No Base44 import.
 *
 * The Base44 build runs the VideoProvider simulator: an admin pastes a public
 * HLS or MP4 test stream, the asset starts processing, and a signed
 * video.asset.ready / video.asset.failed event moves it on.
 */

import { validation } from "./authz.ts";

export const VIDEO_OWNER_TYPES = Object.freeze(["title", "episode"]);
export const VIDEO_ASSET_ROLES = Object.freeze(["main", "trailer", "extra"]);
export const VIDEO_STATUSES = Object.freeze(["uploading", "processing", "ready", "failed"]);
export const SUBTITLE_KINDS = Object.freeze(["subtitles", "captions", "sdh"]);
export const AUDIO_KINDS = Object.freeze(["main", "dub", "description"]);

/** The simulator's provider name and the event types it emits. */
export const VIDEO_PROVIDER = "simulator";
export const VIDEO_EVENT_READY = "video.asset.ready";
export const VIDEO_EVENT_FAILED = "video.asset.failed";

export const DEFAULT_MAX_RESOLUTION = "1080p";
export const DEFAULT_DURATION_SEC = 5400;

/** A public HLS (.m3u8) or MP4 URL, validated before it is stored. */
export function normalizePlaybackRef(value) {
  const ref = String(value ?? "").trim();
  if (!ref) throw validation("Paste the stream URL for this asset.");
  if (!/^https?:\/\//i.test(ref)) throw validation("The stream URL must start with http:// or https://.");
  if (!/\.(m3u8|mp4)(\?.*)?$/i.test(ref)) {
    throw validation(
      "This is a web page, not a video stream. Use an HLS (.m3u8) or MP4 link. " +
        "In production, trailers are uploaded to the video platform.",
    );
  }
  if (ref.length > 2000) throw validation("That stream URL is too long.");
  return ref;
}

export function normalizeOwnerType(value) {
  const ownerType = String(value ?? "");
  if (!VIDEO_OWNER_TYPES.includes(ownerType)) throw validation("Choose a title or an episode.");
  return ownerType;
}

export function normalizeAssetRole(value) {
  const role = String(value ?? "main");
  if (!VIDEO_ASSET_ROLES.includes(role)) throw validation("Choose main, trailer or extra.");
  return role;
}

export function normalizeSubtitleKind(value) {
  const kind = String(value ?? "subtitles");
  if (!SUBTITLE_KINDS.includes(kind)) throw validation("Choose a subtitle kind.");
  return kind;
}

export function normalizeAudioKind(value) {
  const kind = String(value ?? "main");
  if (!AUDIO_KINDS.includes(kind)) throw validation("Choose an audio kind.");
  return kind;
}

/** A subtitle must be WebVTT text. */
export function validateVttContent(text) {
  const content = String(text ?? "");
  if (!content.trim()) throw validation("That subtitle file is empty.");
  if (!/^WEBVTT/.test(content.trimStart())) {
    throw validation("Subtitles must be WebVTT (.vtt). An .srt file is converted before upload.");
  }
  if (content.length > 500000) throw validation("That subtitle file is too large.");
  return content;
}

/** True when this owner has a main asset the player can serve. */
export function hasReadyMainAsset(assets) {
  return (Array.isArray(assets) ? assets : []).some(
    (row) => row.asset_role === "main" && row.status === "ready" && Boolean(row.playback_ref),
  );
}

/** The payload the simulator signs for a status change. */
export function videoEventPayload(kind, asset, nowIso) {
  const ready = kind === "ready";
  return {
    provider: VIDEO_PROVIDER,
    capability: "video",
    event_type: ready ? VIDEO_EVENT_READY : VIDEO_EVENT_FAILED,
    external_id: `video_${asset?.id ?? "asset"}_${kind}_${Date.parse(nowIso) || Date.now()}`,
    payload: {
      video_asset_id: asset?.id ?? "",
      duration_sec: Number(asset?.duration_sec) > 0 ? Number(asset.duration_sec) : DEFAULT_DURATION_SEC,
      max_resolution: asset?.max_resolution || DEFAULT_MAX_RESOLUTION,
      error_message: ready ? "" : asset?.error_message || "The provider could not process this file.",
    },
  };
}

/** The asset fields a video.asset.* event writes. */
export function videoEventPatch(kind, payload) {
  if (kind === "ready") {
    return {
      status: "ready",
      duration_sec: Number(payload?.duration_sec) || DEFAULT_DURATION_SEC,
      max_resolution: String(payload?.max_resolution || DEFAULT_MAX_RESOLUTION),
      error_message: "",
    };
  }
  return {
    status: "failed",
    error_message: String(payload?.error_message || "The provider could not process this file.").slice(0, 500),
  };
}

/** The role label the UI shows. */
export function roleLabel(role) {
  return String(role ?? "").replace(/_/g, " ");
}

export default VIDEO_STATUSES;