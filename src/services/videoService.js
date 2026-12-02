import { adapter } from "@/api/adapter";
import { storageService } from "@/services/storageService";
import { readSubtitleFile } from "@/domain/subtitles";

const call = (functionName, payload = {}) => adapter.functions.invoke(functionName, payload);

/**
 * Video assets, subtitles and audio tracks. The provider is the Base44 video
 * simulator; real delivery and DRM are connected on our own servers.
 */
export const videoService = {
  list: (filters = {}) => call("videoAssets_list", filters),
  listForOwner: ({ owner_type, owner_id }) => call("videoAssets_list", { owner_type, owner_id }),
  create: (input) => call("videoAsset_create", input),
  update: (input) => call("videoAsset_update", input),
  remove: (id) => call("videoAsset_delete", { id }),
  simulateReady: (id) => call("video_simulateReady", { id }),
  simulateFailure: (id) => call("video_simulateFailure", { id }),
  playbackErrors: (limit = 50) => call("playback_errors_list", { limit }),

  /** Converts .srt to .vtt in the browser, uploads it, then records the track. */
  async uploadSubtitle({ video_asset_id, language_code, kind, is_default, file }) {
    const vtt = await readSubtitleFile(file);
    const baseName = String(file.name ?? "captions").replace(/\.(srt|vtt)$/i, "");
    const converted = new File([vtt], `${baseName}.vtt`, { type: "text/vtt" });
    const { file_key, file_url } = await storageService.upload(converted, {
      purpose: "subtitle",
      maxSizeMb: 2,
      allowedTypes: ["text/vtt", "text/plain", "application/octet-stream", ""],
    });
    return call("subtitle_upload", {
      video_asset_id,
      language_code,
      kind,
      file_key,
      file_url,
      content: vtt,
      is_default,
    });
  },

  deleteSubtitle: (id) => call("subtitle_delete", { id }),
  setDefaultSubtitle: (id) => call("subtitle_setDefault", { id }),
  upsertAudio: (input) => call("audioTrack_upsert", input),
  deleteAudio: (id) => call("audioTrack_delete", { id }),
};

export default videoService;