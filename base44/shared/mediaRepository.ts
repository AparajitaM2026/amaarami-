/**
 * Media repository — the Base44 side of artwork, video, rights and collections.
 *
 * One factory so every function in P10–P12 reads and writes the same way. The
 * logic modules themselves receive this object and stay portable.
 */

import { createCatalogueRepository } from "./catalogue.ts";

// ===== REPOSITORY (Base44) =====
export function createMediaRepository(base44) {
  const db = base44.asServiceRole.entities;
  const artwork = db.Artwork;
  const videos = db.VideoAsset;
  const subtitles = db.SubtitleTrack;
  const audio = db.AudioTrack;
  const collections = db.Collection;
  const collectionItems = db.CollectionItem;
  const licensors = db.Licensor;
  const windows = db.LicenceWindow;
  const settings = db.SystemSetting;
  const events = db.IntegrationEvent;

  const base = createCatalogueRepository(base44);

  return {
    ...base,

    /* ---- artwork ---- */
    listArtworks(ownerType, ownerId) {
      return artwork.filter({ owner_type: ownerType, owner_id: ownerId }, "-created_date", 60);
    },
    async listArtworksByOwners(ownerType, ownerIds) {
      if (!ownerIds?.length) return [];
      return artwork.filter(
        { owner_type: ownerType, owner_id: { $in: ownerIds } },
        "-created_date",
        500,
      );
    },
    getArtwork(id) {
      return artwork.get(id).catch(() => null);
    },
    async listArtworkSlot({ owner_type, owner_id, artwork_type, language_code }) {
      return artwork.filter({ owner_type, owner_id, artwork_type, language_code }, "-created_date", 30);
    },
    createArtwork(data) {
      return artwork.create(data);
    },
    updateArtwork(id, patch) {
      return artwork.update(id, patch);
    },
    deleteArtwork(id) {
      return artwork.delete(id);
    },
    async deleteArtworksForOwners(ownerType, ownerIds) {
      if (!ownerIds?.length) return;
      return artwork.deleteMany({ owner_type: ownerType, owner_id: { $in: ownerIds } });
    },

    /* ---- video assets ---- */
    listVideoAssets(query = {}, limit = 300) {
      return videos.filter(query, "-updated_date", limit);
    },
    async listVideoAssetsByOwner(ownerType, ownerId) {
      return videos.filter({ owner_type: ownerType, owner_id: ownerId }, "-created_date", 100);
    },
    async listVideoAssetsByOwnerIds(ownerType, ownerIds) {
      if (!ownerIds?.length) return [];
      return videos.filter(
        { owner_type: ownerType, owner_id: { $in: ownerIds } },
        "-created_date",
        500,
      );
    },
    getVideoAsset(id) {
      return videos.get(id).catch(() => null);
    },
    createVideoAsset(data) {
      return videos.create(data);
    },
    updateVideoAsset(id, patch) {
      return videos.update(id, patch);
    },
    deleteVideoAsset(id) {
      return videos.delete(id);
    },
    async deleteVideoAssetsForOwners(ownerType, ownerIds) {
      if (!ownerIds?.length) return;
      return videos.deleteMany({ owner_type: ownerType, owner_id: { $in: ownerIds } });
    },

    /* ---- subtitles + audio ---- */
    listSubtitles(assetId) {
      return subtitles.filter({ video_asset_id: assetId }, "language_code", 100);
    },
    async listSubtitlesByAssetIds(assetIds) {
      if (!assetIds?.length) return [];
      return subtitles.filter({ video_asset_id: { $in: assetIds } }, "language_code", 500);
    },
    getSubtitle(id) {
      return subtitles.get(id).catch(() => null);
    },
    createSubtitle(data) {
      return subtitles.create(data);
    },
    updateSubtitle(id, patch) {
      return subtitles.update(id, patch);
    },
    deleteSubtitle(id) {
      return subtitles.delete(id);
    },
    async clearDefaultSubtitles(assetId, keepId) {
      const rows = await subtitles.filter({ video_asset_id: assetId }, "language_code", 100);
      for (const row of rows) {
        if (row.id === keepId || !row.is_default) continue;
        await subtitles.update(row.id, { is_default: false });
      }
    },
    async deleteSubtitlesByAssetIds(assetIds) {
      if (!assetIds?.length) return;
      return subtitles.deleteMany({ video_asset_id: { $in: assetIds } });
    },
    listAudioTracks(assetId) {
      return audio.filter({ video_asset_id: assetId }, "language_code", 100);
    },
    async listAudioByAssetIds(assetIds) {
      if (!assetIds?.length) return [];
      return audio.filter({ video_asset_id: { $in: assetIds } }, "language_code", 500);
    },
    getAudioTrack(id) {
      return audio.get(id).catch(() => null);
    },
    createAudioTrack(data) {
      return audio.create(data);
    },
    updateAudioTrack(id, patch) {
      return audio.update(id, patch);
    },
    deleteAudioTrack(id) {
      return audio.delete(id);
    },
    async clearDefaultAudio(assetId, keepId) {
      const rows = await audio.filter({ video_asset_id: assetId }, "language_code", 100);
      for (const row of rows) {
        if (row.id === keepId || !row.is_default) continue;
        await audio.update(row.id, { is_default: false });
      }
    },
    async deleteAudioByAssetIds(assetIds) {
      if (!assetIds?.length) return;
      return audio.deleteMany({ video_asset_id: { $in: assetIds } });
    },

    /* ---- collections ---- */
    listCollections(query = {}, limit = 200) {
      return collections.filter(query, "-created_date", limit);
    },
    getCollection(id) {
      return collections.get(id).catch(() => null);
    },
    async findCollectionBySlug(slug) {
      const rows = await collections.filter({ slug }, "-created_date", 1);
      return rows[0] ?? null;
    },
    createCollection(data) {
      return collections.create(data);
    },
    updateCollection(id, patch) {
      return collections.update(id, patch);
    },
    deleteCollection(id) {
      return collections.delete(id);
    },
    listCollectionItems(collectionId) {
      return collectionItems.filter({ collection_id: collectionId }, "sort_order", 200);
    },
    async listCollectionItemsByCollectionIds(collectionIds) {
      if (!collectionIds?.length) return [];
      return collectionItems.filter(
        { collection_id: { $in: collectionIds } },
        "sort_order",
        1000,
      );
    },
    createCollectionItems(rows) {
      return collectionItems.bulkCreate(rows);
    },
    async deleteCollectionItems(collectionId) {
      return collectionItems.deleteMany({ collection_id: collectionId });
    },

    /* ---- rights ---- */
    listLicensors(query = {}, limit = 200) {
      return licensors.filter(query, "name", limit);
    },
    getLicensor(id) {
      return licensors.get(id).catch(() => null);
    },
    async findLicensorByName(name) {
      const rows = await licensors.filter({ name }, "-created_date", 1);
      return rows[0] ?? null;
    },
    createLicensor(data) {
      return licensors.create(data);
    },
    updateLicensor(id, patch) {
      return licensors.update(id, patch);
    },
    deleteLicensor(id) {
      return licensors.delete(id);
    },
    listLicenceWindows(query = {}, limit = 500) {
      return windows.filter(query, "end_at", limit);
    },
    listLicenceWindowsByTitle(titleId) {
      return windows.filter({ title_id: titleId }, "start_at", 100);
    },
    async listLicenceWindowsByTitleIds(titleIds) {
      if (!titleIds?.length) return [];
      return windows.filter({ title_id: { $in: titleIds } }, "start_at", 1000);
    },
    async listWindowsByLicensor(licensorId) {
      return windows.filter({ licensor_id: licensorId }, "-created_date", 1);
    },
    getLicenceWindow(id) {
      return windows.get(id).catch(() => null);
    },
    createLicenceWindow(data) {
      return windows.create(data);
    },
    updateLicenceWindow(id, patch) {
      return windows.update(id, patch);
    },
    deleteLicenceWindow(id) {
      return windows.delete(id);
    },
    async deleteLicenceWindowsByTitleIds(titleIds) {
      if (!titleIds?.length) return;
      return windows.deleteMany({ title_id: { $in: titleIds } });
    },

    /* ---- episodes in bulk (video list decoration) ---- */
    async listEpisodesByIds(episodeIds) {
      if (!episodeIds?.length) return [];
      return db.Episode.filter({ id: { $in: episodeIds } }, "-created_date", 300);
    },

    /* ---- integration events (the shared pipeline) ---- */
    createIntegrationEvent(data) {
      return events.create(data);
    },
    updateIntegrationEvent(id, patch) {
      return events.update(id, patch);
    },
    async findIntegrationEvent(provider, externalId) {
      const rows = await events.filter(
        { provider, external_id: externalId },
        "-created_date",
        1,
      );
      return rows[0] ?? null;
    },
    async applyVideoEvent(payload, kind) {
      const asset = await videos.get(String(payload?.video_asset_id ?? "")).catch(() => null);
      if (!asset) throw new Error("That video asset no longer exists.");
      const { videoEventPatch } = await import("./videoRules.ts");
      return videos.update(asset.id, videoEventPatch(kind, payload));
    },

    /** The repository shape receiveEvent expects, bound to video events. */
    integrationEventRepository() {
      return {
        create: (data) => events.create(data),
        update: (id, patch) => events.update(id, patch),
        async findByExternalId(provider, externalId) {
          const rows = await events.filter(
            { provider, external_id: externalId },
            "-created_date",
            1,
          );
          return rows[0] ?? null;
        },
        applyVideoEvent: async (payload, kind) => {
          const asset = await videos.get(String(payload?.video_asset_id ?? "")).catch(() => null);
          if (!asset) throw new Error("That video asset no longer exists.");
          const { videoEventPatch } = await import("./videoRules.ts");
          return videos.update(asset.id, videoEventPatch(kind, payload));
        },
      };
    },

    /* ---- messages (licence expiry notices) ---- */
    createMessage(data) {
      return db.OutboundMessage.create(data);
    },

    /** Earlier expiry notices, so the job never sends the same one twice. */
    async listExpiryMessages() {
      return db.OutboundMessage.filter({ template_code: "licence.expiry" }, "-created_date", 500);
    },

    /** Staff who may edit rights, plus the platform owner. */
    async listRightsEditors() {
      const { createAuthzRepository } = await import("./authz.ts");
      const authz = createAuthzRepository(base44);
      const users = await db.User.list("-created_date", 500);
      const result = [];
      for (const candidate of users) {
        if (candidate.role === "admin") {
          result.push(candidate);
          continue;
        }
        if (candidate.user_type !== "staff" || (candidate.status ?? "active") !== "active") continue;
        const assignments = await authz.listAssignments(candidate.id);
        const roleIds = assignments.map((row) => row.staff_role_id).filter(Boolean);
        const permissions = await authz.listPermissionsByRoleIds(roleIds);
        if (permissions.some((row) => row.module === "rights" && row.action === "edit")) {
          result.push(candidate);
        }
      }
      return result;
    },

    /* ---- settings ---- */
    async getSettingValue(key, fallback = "") {
      const rows = await settings.filter({ key }, "-created_date", 1);
      return rows[0]?.value ?? fallback;
    },
  };
}

export default createMediaRepository;