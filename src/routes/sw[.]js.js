import { createFileRoute } from "@tanstack/react-router";

/**
 * The service worker.
 *
 * It caches the app shell (the document, the built JS/CSS, the icons and fonts)
 * under a versioned cache name, and refuses everything that could leak or
 * break: /api/*, authenticated navigations answered from the network only (the
 * offline page is the fallback), video manifests and segments, and any URL
 * carrying a query string — which is how a signed file URL looks.
 */
const SCRIPT = String.raw`
const SHELL_CACHE = "wt-shell-v2";
const SHELL_ASSETS = [];

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  // Never intercept or cache requests on localhost / development
  if (self.location.hostname === "localhost" || self.location.hostname === "127.0.0.1") return;

  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Third-party origins (media CDNs, fonts) are left alone.
  if (url.origin !== self.location.origin) return;
  // Never an API or websocket response.
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/ws-")) return;
  // Never video.
  if (VIDEO.test(url.pathname)) return;
  // Never a signed URL: anything with a query string.
  if (url.search) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match("/offline").then((cached) => cached || new Response("", { status: 503 }))
      )
    );
    return;
  }

  if (STATIC.test(url.pathname) || url.pathname.startsWith("/assets/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response && response.ok) cache.put(request, response.clone());
        return response;
      })
    );
  }
});
`;

export const Route = createFileRoute("/sw.js")({
  server: {
    handlers: {
      GET: async () =>
        new Response(SCRIPT, {
          headers: {
            "content-type": "application/javascript; charset=utf-8",
            "cache-control": "no-cache",
            "service-worker-allowed": "/",
          },
        }),
    },
  },
});