/**
 * Data access adapter — the swap point.
 *
 * Milestone 2 replaces this file with a REST adapter that has the same method
 * signatures.
 *
 * Rules for the whole app:
 * 1. This is the ONLY module allowed to import the data layer
 *    (`@/api/base44Client`, `@base44/sdk`, `@/api/entities`, `@/api/integrations`).
 *    Pages, components, hooks and services never import them.
 * 2. Components call hooks, hooks call services (`src/services/*`), services call
 *    this adapter. Services expose business methods (e.g.
 *    `profileService.listForAccount(account_id)`), never raw entity calls.
 * 3. Every method returns plain JSON. Every failure is an AppError whose code is
 *    one of ERROR_CODES — nothing above this file knows a Base44 response shape.
 */
import { getAccessToken } from "@base44/sdk";
import { base44 } from "@/api/base44Client";
import { getAppParams } from "@/lib/app-params";
import { AppError } from "@/domain/errors";
import { ERROR_CODES } from "@/domain/enums";
import { getLanguage } from "@/i18n";

function statusToCode(status) {
  if (!status) return "network";
  if (status === 400 || status === 422) return "validation";
  if (status === 401) return "unauthenticated";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 409) return "conflict";
  if (status === 429) return "rate_limited";
  if (status >= 500) return "server";
  return "unknown";
}

function toCode(candidate, fallback) {
  // Backends may shout their codes (ACCOUNT_SUSPENDED); the adapter's are lowercase.
  const code = String(candidate ?? "").toLowerCase();
  return ERROR_CODES.includes(code) ? code : fallback;
}

/** The backend's own { ok:false, error } body, whatever shape the HTTP client threw. */
function backendErrorBody(error) {
  const body = error?.response?.data ?? error?.data ?? null;
  if (body && typeof body === "object" && body.ok === false && body.error) return body.error;
  return null;
}

/** Any thrown value becomes an AppError with a known code. */
function toAppError(error) {
  if (error instanceof AppError) return error;
  const status = error?.status ?? error?.response?.status;
  const backend = backendErrorBody(error);
  if (backend) {
    return new AppError(
      toCode(backend.code, "unknown"),
      backend.message || "The request could not be completed.",
      backend.details ?? null,
    );
  }
  const code = toCode(error?.code, statusToCode(status));
  const raw = error?.message || "";
  // Never surface the HTTP client's own wording to the user.
  const message = /request failed with status code/i.test(raw)
    ? "The request could not be completed."
    : raw || "The request could not be completed.";
  return new AppError(code, message, error?.details ?? error?.data ?? null);
}

async function run(operation) {
  try {
    return await operation();
  } catch (error) {
    throw toAppError(error);
  }
}

/** Backend functions answer { ok: true, data } or { ok: false, error }. */
function unwrapFunctionBody(body) {
  if (body && typeof body === "object" && body.ok === true) return body.data;
  if (body && typeof body === "object" && body.ok === false) {
    const error = body.error ?? {};
    throw new AppError(
      toCode(error.code, "unknown"),
      error.message || "The backend function failed.",
      error.details ?? null,
    );
  }
  return body;
}

/** Uploads are for signed-in people only, so they carry the session. */
function uploadHeaders() {
  const token = getAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export const adapter = {
  entities: {
    list: (entityName, { sort, limit, skip } = {}) =>
      run(() => base44.entities[entityName].list(sort, limit, skip)),
    filter: (entityName, query = {}, { sort, limit, skip } = {}) =>
      run(() => base44.entities[entityName].filter(query, sort, limit, skip)),
    get: (entityName, id) => run(() => base44.entities[entityName].get(id)),
    create: (entityName, data) => run(() => base44.entities[entityName].create(data)),
    update: (entityName, id, data) => run(() => base44.entities[entityName].update(id, data)),
    remove: (entityName, id) => run(() => base44.entities[entityName].delete(id)),
  },

  functions: {
    // invoke() resolves to the whole HTTP response ({ status, headers, config,
    // data }); the payload is on its .data. Unwrapping here keeps callers on
    // plain JSON only.
    invoke: (functionName, payload = {}) =>
      run(async () => {
        const response = await base44.functions.invoke(functionName, { lang: getLanguage(), ...payload });
        return unwrapFunctionBody(response?.data ?? response);
      }),

    // Fire-and-forget call for page unload (tab close, reload, back button).
    // `keepalive` lets the request outlive the document; a normal fetch is
    // cancelled the moment the page goes away, which is how playback positions
    // were being lost.
    invokeOnUnload: (functionName, payload = {}) => {
      if (typeof window === "undefined") return;
      const { appId, functionsVersion } = getAppParams();
      if (!appId) return;
      const headers = {
        "Content-Type": "application/json",
        "X-App-Id": String(appId),
      };
      const token = getAccessToken();
      if (token) headers.Authorization = `Bearer ${token}`;
      if (functionsVersion) headers["Base44-Functions-Version"] = functionsVersion;
      window
        .fetch(`/api/apps/${appId}/functions/${functionName}`, {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
          keepalive: true,
        })
        .catch(() => {});
    },
  },

  auth: {
    me: () => run(() => base44.auth.me()),
    isAuthenticated: () => run(() => base44.auth.isAuthenticated()),
    login: (nextUrl) => run(() => base44.auth.redirectToLogin(nextUrl)),
    logout: (nextUrl) => run(() => base44.auth.logout(nextUrl)),
    updateMe: (data) => run(() => base44.auth.updateMe(data)),
    register: ({ email, password }) => run(() => base44.auth.register({ email, password })),
    verifyOtp: ({ email, otpCode }) => run(() => base44.auth.verifyOtp({ email, otpCode })),
    resendOtp: (email) => run(() => base44.auth.resendOtp(email)),
    requestPasswordReset: (email) => run(() => base44.auth.resetPasswordRequest(email)),
    resetPassword: ({ resetToken, newPassword }) =>
      run(() => base44.auth.resetPassword({ resetToken, newPassword })),
    setToken: (token) => run(() => base44.auth.setToken(token)),
  },

  files: {
    // Storage plumbing: uploads directly to Fastify backend -> Cloudflare R2 bucket
    upload: (file) =>
      run(async () => {
        const formData = new FormData();
        formData.append("file", file);
        const res = await fetch("/api/v1/files/upload", {
          method: "POST",
          headers: uploadHeaders(),
          body: formData,
        });
        const result = await res.json();
        const fileUrl = result?.file_url || result?.data?.file_url;
        if (!fileUrl) throw new AppError("server", result?.error?.message || "The upload returned no file URL.");
        const segments = fileUrl.split("?")[0].split("/");
        return { file_key: segments[segments.length - 1], file_url: fileUrl };
      }),

    // Ticket attachments are private: the stored file_uri is signed when shown.
    uploadPrivate: (file) =>
      run(async () => {
        const formData = new FormData();
        formData.append("file", file);
        const res = await fetch("/api/v1/files/upload", {
          method: "POST",
          headers: uploadHeaders(),
          body: formData,
        });
        const result = await res.json();
        const fileUrl = result?.file_url || result?.data?.file_url;
        if (!fileUrl) throw new AppError("server", result?.error?.message || "The upload returned no file.");
        return { file_uri: fileUrl };
      }),

    signedUrl: (fileUri, expiresIn = 300) =>
      run(async () => {
        return { signed_url: fileUri || "" };
      }),
  },
};

export default adapter;