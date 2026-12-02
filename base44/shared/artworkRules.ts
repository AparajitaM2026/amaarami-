/**
 * Artwork rules — portable. No Base44 import.
 *
 * The browser measures an image and the backend enforces the same spec, so a
 * record can never describe a size or ratio the slot does not allow.
 */

import { validation } from "./authz.ts";

export const ARTWORK_OWNER_TYPES = Object.freeze([
  "title",
  "season",
  "episode",
  "collection",
  "person",
]);

export const ARTWORK_TYPES = Object.freeze([
  "poster",
  "landscape",
  "hero",
  "mobile_hero",
  "logo",
  "thumbnail",
]);

export const ARTWORK_MAX_BYTES = 10 * 1024 * 1024;
export const ARTWORK_MIME_TYPES = Object.freeze(["image/jpeg", "image/png", "image/webp"]);
/** Ratios must match within 1%. */
export const ARTWORK_RATIO_TOLERANCE = 0.01;

export const ARTWORK_SPECS = Object.freeze({
  poster: { ratio: 2 / 3, ratioLabel: "2:3", minWidth: 1000, minHeight: 1500, label: "Poster" },
  landscape: { ratio: 16 / 9, ratioLabel: "16:9", minWidth: 1920, minHeight: 1080, label: "Landscape" },
  hero: { ratio: 16 / 9, ratioLabel: "16:9", minWidth: 2560, minHeight: 1440, label: "Hero" },
  mobile_hero: { ratio: 4 / 5, ratioLabel: "4:5", minWidth: 1080, minHeight: 1350, label: "Mobile hero" },
  logo: { ratio: null, ratioLabel: "", minWidth: 1000, minHeight: 0, label: "Logo" },
  thumbnail: { ratio: 16 / 9, ratioLabel: "16:9", minWidth: 640, minHeight: 360, label: "Thumbnail" },
});

/** The two slots publishing needs. */
export const REQUIRED_PUBLISH_ARTWORK = Object.freeze(["poster", "landscape"]);

export function artworkSpec(artworkType) {
  const spec = ARTWORK_SPECS[artworkType];
  if (!spec) throw validation("Choose an artwork type.");
  return spec;
}

/**
 * Throws a message naming both the required size/ratio and the uploaded one.
 */
export function validateArtworkDimensions({ artwork_type, width, height }) {
  const spec = artworkSpec(artwork_type);
  const w = Number(width);
  const h = Number(height);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
    throw validation("The image size could not be read. Try another file.");
  }
  const ratioText = spec.ratioLabel ? ` at ${spec.ratioLabel}` : "";
  if (w < spec.minWidth || h < spec.minHeight) {
    throw validation(
      `A ${spec.label.toLowerCase()} must be at least ${spec.minWidth} × ${spec.minHeight} px${ratioText}. ` +
        `This image is ${Math.round(w)} × ${Math.round(h)} px.`,
    );
  }
  if (spec.ratio) {
    const actual = w / h;
    const drift = Math.abs(actual - spec.ratio) / spec.ratio;
    if (drift > ARTWORK_RATIO_TOLERANCE) {
      throw validation(
        `A ${spec.label.toLowerCase()} must be ${spec.ratioLabel} (at least ${spec.minWidth} × ${spec.minHeight} px). ` +
          `This image is ${Math.round(w)} × ${Math.round(h)} px, which is ${actual.toFixed(2)}:1.`,
      );
    }
  }
  return { width: Math.round(w), height: Math.round(h) };
}

/** Empty language means every language. */
export function normalizeArtworkLanguage(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .slice(0, 8);
}

/** The artwork rows for one slot, primary first. */
export function slotRows(artworks, ownerId, artworkType) {
  return (Array.isArray(artworks) ? artworks : [])
    .filter((row) => row.owner_id === ownerId && row.artwork_type === artworkType)
    .sort((left, right) => Number(right.is_primary === true) - Number(left.is_primary === true));
}

export function primaryArtwork(artworks, ownerId, artworkType) {
  return slotRows(artworks, ownerId, artworkType).find((row) => row.is_primary === true) ?? null;
}

/** Publishing needs a primary poster and a primary landscape for this owner. */
export function missingArtworkSlots(artworks, ownerId) {
  return REQUIRED_PUBLISH_ARTWORK.filter((type) => !primaryArtwork(artworks, ownerId, type));
}

export default ARTWORK_SPECS;