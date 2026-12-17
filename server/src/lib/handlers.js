/** A failure with a code the app knows (see ERROR_CODES in src/domain/enums.js). */
export class HandlerError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const invalid = (message) => new HandlerError(400, "validation", message);
export const missing = (message) => new HandlerError(404, "not_found", message);
export const conflict = (message) => new HandlerError(409, "conflict", message);

export const list = (items, extra = {}) => ({ items, total: items.length, ...extra });

/** One page of rows, with the total before paging. */
export function paged(items, { page = 1, page_size = 25 } = {}) {
  const size = Math.min(200, Math.max(1, Number(page_size) || 25));
  const current = Math.max(1, Number(page) || 1);
  return {
    items: items.slice((current - 1) * size, current * size),
    total: items.length,
    page: current,
    page_size: size,
  };
}

/* Reading values that came from a form. */
export const text = (value, max = 5000) => String(value ?? "").trim().slice(0, max);

export const whole = (value) => {
  const number = Number.parseInt(value, 10);
  return Number.isFinite(number) ? number : null;
};

export const date = (value) => {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) throw invalid("That date is not valid.");
  return parsed;
};

export const webAddress = (value, label = "The address") => {
  const url = text(value, 2000);
  if (!/^https:\/\/\S+$/i.test(url)) throw invalid(`${label} must start with https://`);
  return url;
};

export const slugify = (value) =>
  text(value, 120)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** Runs `handlers[name]` and answers the request. Resolves to false when there is none. */
export async function runHandler(handlers, name, payload, request, reply) {
  const handler = Object.hasOwn(handlers, name) ? handlers[name] : null;
  if (!handler) return false;
  try {
    reply.send({ ok: true, data: await handler(payload, request) });
  } catch (err) {
    // Prisma: P2025 = the row is gone, P2002 = the value is already taken.
    const known =
      err instanceof HandlerError
        ? err
        : err.code === "P2025"
          ? missing("It no longer exists.")
          : err.code === "P2002"
            ? conflict("That name, slug or number is already in use.")
            : null;
    if (!known) throw err;
    reply.status(known.status).send({ ok: false, error: { code: known.code, message: known.message } });
  }
  return true;
}
