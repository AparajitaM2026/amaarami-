import { createFileRoute } from "@tanstack/react-router";
import { brand } from "@/config/brand";
import markPng from "@/assets/brand/logo-mark.png?inline";

/**
 * The app icon: the round AmaarAmi mark on a transparent square. Served as
 * SVG (with the mark embedded) so the same file is the tab icon and the
 * installed icon.
 */
function iconSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="${brand.app_name}">
  <image width="512" height="512" href="${markPng}" xlink:href="${markPng}"/>
</svg>`;
}

export const Route = createFileRoute("/icons/icon.svg")({
  server: {
    handlers: {
      GET: async () =>
        new Response(iconSvg(), {
          headers: {
            "content-type": "image/svg+xml; charset=utf-8",
            "cache-control": "public, max-age=86400",
          },
        }),
    },
  },
});
