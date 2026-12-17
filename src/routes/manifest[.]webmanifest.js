import { createFileRoute } from "@tanstack/react-router";
import { brand } from "@/config/brand";

/**
 * The web app manifest, built from brand.js so the installed app carries the
 * product's own name and the dark theme tokens. lang/dir follow the visitor's
 * Accept-Language, which is the only signal a static manifest file can use.
 */
const RTL = ["ar", "he", "ur", "fa"];

function manifestFor(lang) {
  const dir = RTL.includes(lang) ? "rtl" : "ltr";
  return {
    name: brand.app_name,
    short_name: brand.wordmark.split(/\s+/)[0]?.slice(0, 12) || brand.app_name,
    description: "Free Bengali films, web series, shorts and live TV.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#0B0B0F",
    theme_color: "#0B0B0F",
    lang,
    dir,
    categories: ["entertainment", "video"],
    icons: [
      { src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icons/maskable.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}

export const Route = createFileRoute("/manifest.webmanifest")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const header = request.headers.get("accept-language") ?? "";
        const first = header.split(",")[0]?.trim().toLowerCase() ?? "en";
        const lang = first.split("-")[0] || "en";
        return new Response(JSON.stringify(manifestFor(lang)), {
          headers: {
            "content-type": "application/manifest+json; charset=utf-8",
            "cache-control": "public, max-age=300",
          },
        });
      },
    },
  },
});