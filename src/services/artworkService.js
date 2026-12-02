import { adapter } from "@/api/adapter";
import { AppError } from "@/domain/errors";
import { storageService } from "@/services/storageService";
import { readImageDimensions } from "@/domain/images";
import {
  ARTWORK_ACCEPT,
  ARTWORK_MAX_MB,
  artworkFileError,
  artworkSizeError,
  artworkTypeLabel,
} from "@/domain/artwork";
import { t } from "@/i18n";

const call = (functionName, payload = {}) => adapter.functions.invoke(functionName, payload);

/** Artwork of every kind, for any owner type. */
export const artworkService = {
  list: ({ owner_type, owner_id }) => call("artwork_list", { owner_type, owner_id }),

  /**
   * Measures the image, refuses a wrong size or ratio before uploading, then
   * uploads and records the slot.
   */
  async upload({ owner_type, owner_id, artwork_type, language_code = "", is_primary = false, file }) {
    const fileProblem = artworkFileError(file);
    if (fileProblem) {
      throw new AppError("validation", t(fileProblem.key, fileProblem.params), fileProblem.params);
    }
    const { width, height } = await readImageDimensions(file);
    const problem = artworkSizeError({ artwork_type, width, height });
    if (problem) {
      throw new AppError("validation", t(problem.key, problem.params), problem.params);
    }
    const { file_key, file_url } = await storageService.upload(file, {
      purpose: "artwork",
      maxSizeMb: ARTWORK_MAX_MB,
      allowedTypes: ARTWORK_ACCEPT,
    });
    return call("artwork_create", {
      owner_type,
      owner_id,
      artwork_type,
      language_code,
      image_key: file_key,
      image_url: file_url,
      width,
      height,
      is_primary,
    });
  },

  setPrimary: (id) => call("artwork_setPrimary", { id }),
  remove: (id) => call("artwork_delete", { id }),
};

export default artworkService;