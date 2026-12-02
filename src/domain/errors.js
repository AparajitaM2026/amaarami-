import { ERROR_CODES } from "@/domain/enums";

/**
 * The one error type the UI ever sees.
 *
 * `code` is always one of ERROR_CODES, so callers (and translations) can branch
 * on it without knowing which backend produced the failure. `details` carries
 * whatever extra context the layer below could give (field errors, provider
 * payload) and is never shown raw to a subscriber.
 */
export class AppError extends Error {
  constructor(code, message, details = null) {
    super(message || code);
    this.name = "AppError";
    this.code = ERROR_CODES.includes(code) ? code : "unknown";
    this.details = details ?? null;
  }
}

/** True when `error` is an AppError carrying `code`. */
export function isAppError(error, code) {
  return error instanceof AppError && (!code || error.code === code);
}

export default AppError;