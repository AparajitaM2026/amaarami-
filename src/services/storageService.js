import { adapter } from "@/api/adapter";
import { AppError } from "@/domain/errors";
import { t } from "@/i18n";

const DEFAULT_MAX_SIZE_MB = 10;
const DEFAULT_ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

/**
 * The only path a file takes into the product. Validation happens here, before
 * anything is uploaded, so a rejected file never reaches storage.
 */
export const storageService = {
  /**
   * upload(file, { purpose, maxSizeMb, allowedTypes })
   * → { file_key, file_url }, the pair every entity stores.
   */
  async upload(file, { purpose, maxSizeMb = DEFAULT_MAX_SIZE_MB, allowedTypes = DEFAULT_ALLOWED_TYPES } = {}) {
    if (!file) {
      throw new AppError("validation", t("validation.file_missing"), { purpose });
    }

    if (!allowedTypes.includes(file.type)) {
      throw new AppError("validation", t("validation.file_type"), {
        type: file.type || null,
        allowedTypes,
      });
    }

    const maxBytes = maxSizeMb * 1024 * 1024;
    if (typeof file.size === "number" && file.size > maxBytes) {
      throw new AppError("validation", t("validation.file_size", { max: maxSizeMb }), {
        size: file.size,
        maxBytes,
      });
    }

    const { file_key, file_url } = await adapter.files.upload(file);
    return { file_key, file_url };
  },
};

export default storageService;