/**
 * Video assets, subtitles and audio tracks — portable logic.
 *
 * The VideoProvider interface is createAsset / getAsset / getPlaybackUrl. In
 * Base44 only the simulator exists: it stores the pasted stream URL, starts the
 * asset in "processing", and status changes arrive as signed integration
 * events (video.asset.ready / video.asset.failed).
 */

import { validation, notFound, conflict } from "./authz.ts";
import { auditRow, moduleForType } from "./catalogue.ts";
import { canonicalPayload, hmacHex, receiveEvent } from "./integration.ts";
import {
  VIDEO_ASSET_ROLES,
  VIDEO_STATUSES,
  normalizeAudioKind,
  normalizeAssetRole,
  normalizeOwnerType,
  normalizePlaybackRef,
  normalizeSubtitleKind,
  validateVttContent,
  videoEventPayload,
} from "./videoRules.ts";

/** The owner record plus the permission module its video belongs to. */
export async function resolveVideoOwner(repo, ownerType, ownerId) {
  const type = normalizeOwnerType(ownerType);
  const id = String(ownerId ?? "");
  if (!id) throw validation("Choose the title or episode this asset belongs to.");
  if (type === "title") {
    const title = await repo.getTitle(id);
    if (!title || title.deleted_at) throw notFound("That title no longer exists.");
    return { owner: title, module: moduleForType(title.type), title };
  }
  const episode = await repo.getEpisode(id);
  if (!episode) throw notFound("That episode no longer exists.");
  return { owner: episode, module: "series", title: await repo.getTitle(episode.title_id) };
}

/** The simulator half of the VideoProvider interface. */
export function createVideoSimulator(nowIso) {
  return {
    name: "simulator",
    async createAsset({ playback_ref, asset_role }) {
      return {
        provider: "simulator",
        provider_asset_id: `sim_${crypto.randomUUID()}`,
        playback_ref,
        asset_role,
        status: "processing",
        has_drm: false,
        is_simulated: true,
        created_at: nowIso,
      };
    },
    async getAsset(asset) {
      return {
        provider_asset_id: asset?.provider_asset_id ?? "",
        status: asset?.status ?? "processing",
        playback_ref: asset?.playback_ref ?? "",
      };
    },
    async getPlaybackUrl(asset) {
      return { url: asset?.playback_ref ?? "" };
    },
  };
}

export async function listVideoAssets(repo, guard, input) {
  await guard("video_assets", "view");
  const query = {};
  if (input?.status && VIDEO_STATUSES.includes(String(input.status))) query.status = String(input.status);
  if (input?.owner_type) query.owner_type = String(input.owner_type);
  if (input?.owner_id) query.owner_id = String(input.owner_id);
  if (input?.asset_role && VIDEO_ASSET_ROLES.includes(String(input.asset_role))) {
    query.asset_role = String(input.asset_role);
  }
  const rows = await repo.listVideoAssets(query, 300);

  const titleIds = [...new Set(rows.filter((row) => row.owner_type === "title").map((row) => row.owner_id))];
  const episodeIds = [...new Set(rows.filter((row) => row.owner_type === "episode").map((row) => row.owner_id))];
  const [titles, episodes] = await Promise.all([
    titleIds.length ? repo.listTitles({ id: { $in: titleIds } }, "-created_date", 300) : [],
    episodeIds.length ? repo.listEpisodesByIds(episodeIds) : [],
  ]);
  const titleById = new Map(titles.map((row) => [row.id, row]));
  const episodeById = new Map(episodes.map((row) => [row.id, row]));

  const items = rows.map((row) => {
    const episode = episodeById.get(row.owner_id);
    const title = row.owner_type === "title" ? titleById.get(row.owner_id) : titleById.get(episode?.title_id);
    return {
      ...row,
      owner_name: episode ? episode.name : title?.original_title ?? "",
      title_id: episode?.title_id ?? title?.id ?? "",
      title_name: title?.original_title ?? "",
    };
  });
  return { items, total: items.length, page: 1, page_size: items.length };
}

export async function listOwnerVideoAssets(repo, guard, input) {
  const { owner, module } = await resolveVideoOwner(repo, input?.owner_type, input?.owner_id);
  await guard(module, "view");
  const assets = await repo.listVideoAssetsByOwner(input.owner_type, owner.id);
  const assetIds = assets.map((row) => row.id);
  const [subtitleRows, audioRows] = await Promise.all([
    repo.listSubtitlesByAssetIds(assetIds),
    repo.listAudioByAssetIds(assetIds),
  ]);
  return {
    items: assets.map((asset) => ({
      ...asset,
      subtitles: subtitleRows.filter((row) => row.video_asset_id === asset.id),
      audio_tracks: audioRows.filter((row) => row.video_asset_id === asset.id),
    })),
    total: assets.length,
    page: 1,
    page_size: assets.length,
  };
}

export async function createVideoAsset(repo, guard, user, input, req) {
  await guard("video_assets", "create");
  const { owner, title } = await resolveVideoOwner(repo, input?.owner_type, input?.owner_id);
  const asset_role = normalizeAssetRole(input?.asset_role);
  const playback_ref = normalizePlaybackRef(input?.playback_ref);

  const provider = createVideoSimulator(new Date().toISOString());
  const created = await provider.createAsset({ playback_ref, asset_role });

  const saved = await repo.createVideoAsset({
    owner_type: String(input.owner_type),
    owner_id: owner.id,
    asset_role,
    provider: created.provider,
    provider_asset_id: created.provider_asset_id,
    playback_ref,
    status: "processing",
    duration_sec: null,
    has_drm: false,
    max_resolution: "",
    error_message: "",
    is_simulated: true,
  });

  if (input.owner_type === "episode" && asset_role === "main") {
    await repo.updateEpisode(owner.id, { video_asset_id: saved.id });
  }

  await repo.createAudit(
    auditRow(user, req, {
      action: "catalogue.video.create",
      entity_type: "VideoAsset",
      entity_id: saved.id,
      after: {
        owner_type: saved.owner_type,
        owner_id: saved.owner_id,
        asset_role,
        title: title?.original_title ?? "",
      },
    }),
  );
  return saved;
}

export async function updateVideoAsset(repo, guard, user, input, req) {
  await guard("video_assets", "edit");
  const asset = await repo.getVideoAsset(String(input?.id ?? ""));
  if (!asset) throw notFound("That video asset no longer exists.");

  const patch = {};
  if (input?.playback_ref !== undefined) patch.playback_ref = normalizePlaybackRef(input.playback_ref);
  if (input?.asset_role !== undefined) patch.asset_role = normalizeAssetRole(input.asset_role);
  if (input?.max_resolution !== undefined) {
    patch.max_resolution = String(input.max_resolution ?? "").trim().slice(0, 20);
  }
  const saved = await repo.updateVideoAsset(asset.id, patch);
  await repo.createAudit(
    auditRow(user, req, {
      action: "catalogue.video.update",
      entity_type: "VideoAsset",
      entity_id: asset.id,
      before: { playback_ref: asset.playback_ref, asset_role: asset.asset_role },
      after: patch,
    }),
  );
  return saved;
}

/** A main asset cannot be removed from a published owner. */
export async function deleteVideoAsset(repo, guard, user, input, req) {
  await guard("video_assets", "delete");
  const asset = await repo.getVideoAsset(String(input?.id ?? ""));
  if (!asset) throw notFound("That video asset no longer exists.");

  if (asset.asset_role === "main") {
    const owner =
      asset.owner_type === "episode"
        ? await repo.getEpisode(asset.owner_id)
        : await repo.getTitle(asset.owner_id);
    if (owner?.status === "published") {
      throw conflict("Unpublish this content before removing its main video.");
    }
  }

  await repo.deleteSubtitlesByAssetIds([asset.id]);
  await repo.deleteAudioByAssetIds([asset.id]);
  await repo.deleteVideoAsset(asset.id);

  if (asset.owner_type === "episode" && asset.asset_role === "main") {
    await repo.updateEpisode(asset.owner_id, { video_asset_id: "" });
  }

  await repo.createAudit(
    auditRow(user, req, {
      action: "catalogue.video.delete",
      entity_type: "VideoAsset",
      entity_id: asset.id,
      before: asset,
    }),
  );
  return { id: asset.id };
}

/**
 * Emits a signed video.asset.ready / video.asset.failed event and runs the
 * shared P03 pipeline, so it lands in Integration Events like any other event.
 */
export async function simulateVideoEvent(repo, eventRepo, guard, user, input, kind, secret, nowIso, req) {
  await guard("video_assets", "edit");
  const asset = await repo.getVideoAsset(String(input?.id ?? ""));
  if (!asset) throw notFound("That video asset no longer exists.");

  const event = videoEventPayload(kind, asset, nowIso);
  const signature = await hmacHex(secret, canonicalPayload(event));
  const result = await receiveEvent(eventRepo, { ...event, signature }, { secret, nowIso });

  await repo.createAudit(
    auditRow(user, req, {
      action: `catalogue.video.simulate_${kind}`,
      entity_type: "VideoAsset",
      entity_id: asset.id,
      after: { event_id: result.record.id, processing_status: result.record.processing_status },
    }),
  );

  return {
    event_id: result.record.id,
    processing_status: result.record.processing_status,
    video_asset_id: asset.id,
  };
}

export async function uploadSubtitle(repo, guard, user, input, req) {
  await guard("video_assets", "edit");
  const asset = await repo.getVideoAsset(String(input?.video_asset_id ?? ""));
  if (!asset) throw notFound("That video asset no longer exists.");

  const language_code = String(input?.language_code ?? "").trim().toLowerCase().slice(0, 8);
  if (!language_code) throw validation("Choose the subtitle language.");
  const file_url = String(input?.file_url ?? "").trim();
  if (!file_url) throw validation("Upload the .vtt file first.");
  validateVttContent(input?.content ?? "WEBVTT\n\n");

  const is_default = input?.is_default === true;
  const saved = await repo.createSubtitle({
    video_asset_id: asset.id,
    language_code,
    kind: normalizeSubtitleKind(input?.kind),
    file_key: String(input?.file_key ?? "").trim().slice(0, 300),
    file_url,
    format: "vtt",
    is_default,
    status: "ready",
  });
  if (is_default) await repo.clearDefaultSubtitles(asset.id, saved.id);

  await repo.createAudit(
    auditRow(user, req, {
      action: "catalogue.subtitle.upload",
      entity_type: "SubtitleTrack",
      entity_id: saved.id,
      after: { video_asset_id: asset.id, language_code, kind: saved.kind },
    }),
  );
  return saved;
}

export async function deleteSubtitle(repo, guard, user, input, req) {
  await guard("video_assets", "delete");
  const track = await repo.getSubtitle(String(input?.id ?? ""));
  if (!track) throw notFound("That subtitle no longer exists.");
  await repo.deleteSubtitle(track.id);
  await repo.createAudit(
    auditRow(user, req, {
      action: "catalogue.subtitle.delete",
      entity_type: "SubtitleTrack",
      entity_id: track.id,
      before: track,
    }),
  );
  return { id: track.id };
}

export async function setDefaultSubtitle(repo, guard, user, input, req) {
  await guard("video_assets", "edit");
  const track = await repo.getSubtitle(String(input?.id ?? ""));
  if (!track) throw notFound("That subtitle no longer exists.");
  await repo.clearDefaultSubtitles(track.video_asset_id, track.id);
  const saved = await repo.updateSubtitle(track.id, { is_default: true });
  await repo.createAudit(
    auditRow(user, req, {
      action: "catalogue.subtitle.default",
      entity_type: "SubtitleTrack",
      entity_id: track.id,
    }),
  );
  return saved;
}

export async function upsertAudioTrack(repo, guard, user, input, req) {
  await guard("video_assets", "edit");
  const asset = await repo.getVideoAsset(String(input?.video_asset_id ?? ""));
  if (!asset) throw notFound("That video asset no longer exists.");
  const language_code = String(input?.language_code ?? "").trim().toLowerCase().slice(0, 8);
  if (!language_code) throw validation("Choose the audio language.");
  const fields = {
    video_asset_id: asset.id,
    language_code,
    kind: normalizeAudioKind(input?.kind),
    label: String(input?.label ?? "").trim().slice(0, 80),
    provider_track_ref: String(input?.provider_track_ref ?? "").trim().slice(0, 200),
    is_default: input?.is_default === true,
  };
  const existing = input?.id ? await repo.getAudioTrack(String(input.id)) : null;
  const saved = existing
    ? await repo.updateAudioTrack(existing.id, fields)
    : await repo.createAudioTrack(fields);
  if (fields.is_default) await repo.clearDefaultAudio(asset.id, saved.id);

  await repo.createAudit(
    auditRow(user, req, {
      action: existing ? "catalogue.audio.update" : "catalogue.audio.create",
      entity_type: "AudioTrack",
      entity_id: saved.id,
      after: { language_code, kind: fields.kind },
    }),
  );
  return saved;
}

export async function deleteAudioTrack(repo, guard, user, input, req) {
  await guard("video_assets", "delete");
  const track = await repo.getAudioTrack(String(input?.id ?? ""));
  if (!track) throw notFound("That audio track no longer exists.");
  await repo.deleteAudioTrack(track.id);
  await repo.createAudit(
    auditRow(user, req, {
      action: "catalogue.audio.delete",
      entity_type: "AudioTrack",
      entity_id: track.id,
      before: track,
    }),
  );
  return { id: track.id };
}

export default listVideoAssets;