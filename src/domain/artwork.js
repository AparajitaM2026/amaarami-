/**
 * Artwork slots, mirrored in the browser so the editor can refuse a wrong file
 * before uploading it. The backend validates the same spec again.
 * Ratios must match within 1%.
 */

import { t } from "@/i18n";

export const ARTWORK_SLOTS = [
  {
    value: "poster",
    labelKey: "catalogue.artwork.type_poster",
    ratio: 2 / 3,
    ratioLabel: "2:3",
    minWidth: 1000,
    minHeight: 1500,
    boxClass: "aspect-[2/3]",
    sizeClass: "w-24",
  },
  {
    value: "landscape",
    labelKey: "catalogue.artwork.type_landscape",
    ratio: 16 / 9,
    ratioLabel: "16:9",
    minWidth: 1920,
    minHeight: 1080,
    boxClass: "aspect-[16/9]",
    sizeClass: "w-40",
  },
  {
    value: "hero",
    labelKey: "catalogue.artwork.type_hero",
    ratio: 16 / 9,
    ratioLabel: "16:9",
    minWidth: 2560,
    minHeight: 1440,
    boxClass: "aspect-[16/9]",
    sizeClass: "w-40",
  },
  {
    value: "mobile_hero",
    labelKey: "catalogue.artwork.type_mobile_hero",
    ratio: 4 / 5,
    ratioLabel: "4:5",
    minWidth: 1080,
    minHeight: 1350,
    boxClass: "aspect-[4/5]",
    sizeClass: "w-28",
  },
  {
    value: "logo",
    labelKey: "catalogue.artwork.type_logo",
    ratio: null,
    ratioLabel: "",
    minWidth: 1000,
    minHeight: 0,
    boxClass: "aspect-[2/1]",
    sizeClass: "w-32",
  },
  {
    value: "thumbnail",
    labelKey: "catalogue.artwork.type_thumbnail",
    ratio: 16 / 9,
    ratioLabel: "16:9",
    minWidth: 640,
    minHeight: 360,
    boxClass: "aspect-[16/9]",
    sizeClass: "w-32",
  },
];

export const ARTWORK_MAX_MB = 10;
export const ARTWORK_ACCEPT = ["image/jpeg", "image/png", "image/webp"];

export function artworkSlot(type) {
  return ARTWORK_SLOTS.find((slot) => slot.value === type) ?? null;
}

/** "hero" → "hero image", the wording the size errors use. */
export function artworkTypeLabel(type) {
  const slot = artworkSlot(type);
  if (!slot) return "image";
  return `${t(slot.labelKey).toLowerCase()} image`;
}

/**
 * Returns an i18n error ({ key, params }) for the file itself or null. The
 * MIME type decides, never the file name, so a "poster.jpg.jpeg" still passes.
 */
export function artworkFileError(file) {
  if (!file) return { key: "validation.file_missing", params: {} };
  if (!ARTWORK_ACCEPT.includes(file.type)) {
    return { key: "catalogue.artwork.err_type", params: {} };
  }
  const maxBytes = ARTWORK_MAX_MB * 1024 * 1024;
  if (typeof file.size === "number" && file.size > maxBytes) {
    return {
      key: "catalogue.artwork.err_size",
      params: { size: (file.size / (1024 * 1024)).toFixed(1), max: ARTWORK_MAX_MB },
    };
  }
  return null;
}

/**
 * Returns an i18n error ({ key, params, labelKey }) or null. The ratio check
 * uses the same 1% tolerance as the backend.
 */
export function artworkSizeError({ artwork_type, width, height }) {
  const slot = artworkSlot(artwork_type);
  if (!slot) return { key: "errors.validation", params: {} };
  const params = {
    type: slot.value,
    ratio: slot.ratioLabel,
    min_w: slot.minWidth,
    min_h: slot.minHeight,
    width,
    height,
    type_label: artworkTypeLabel(slot.value),
    ratio_suffix: slot.ratioLabel ? ` (${slot.ratioLabel})` : "",
  };
  if (width < slot.minWidth || height < slot.minHeight) {
    return { key: "catalogue.artwork.err_too_small", params, labelKey: slot.labelKey };
  }
  if (slot.ratio) {
    const drift = Math.abs(width / height - slot.ratio) / slot.ratio;
    if (drift > 0.01) {
      return { key: "catalogue.artwork.err_ratio", params, labelKey: slot.labelKey };
    }
  }
  return null;
}