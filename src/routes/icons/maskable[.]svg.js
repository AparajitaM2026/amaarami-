import { createFileRoute } from "@tanstack/react-router";
import { brand } from "@/config/brand";
import maskablePng from "@/assets/brand/icon-maskable-512.png?inline";

/** The maskable variant: the round mark inside the safe zone on the dark surface. */
function maskableSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="${brand.app_name}">
  <image width="512" height="512" href="${maskablePng}" xlink:href="${maskablePng}"/>
</svg>`;
}

export const Route = createFileRoute("/icons/maskable.svg")({
  server: {
    handlers: {
      GET: async () =>
        new Response(maskableSvg(), {
          headers: {
            "content-type": "image/svg+xml; charset=utf-8",
            "cache-control": "public, max-age=86400",
          },
        }),
    },
  },
});
