import { createFileRoute } from "@tanstack/react-router";
import { brand } from "@/config/brand";

/**
 * The app icon, drawn from the brand mark: the wordmark's initials on the dark
 * surface inside the brand's amber tile. Served as SVG so the same file is the
 * 192 px tab icon and the 512 px installed icon.
 */
function iconSvg({ maskable }) {
  const initials =
    brand.wordmark
      .split(/\s+/)
      .map((word) => word[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || brand.app_name.slice(0, 2).toUpperCase();
  // A maskable icon keeps its artwork inside the safe zone.
  const inset = maskable ? 96 : 28;
  const radius = maskable ? 0 : 96;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="${brand.app_name}">
  <rect width="512" height="512" rx="${radius}" fill="#0B0B0F"/>
  <rect x="${inset}" y="${inset}" width="${512 - inset * 2}" height="${512 - inset * 2}" rx="${maskable ? 72 : 72}" fill="#F2A900"/>
  <text x="256" y="256" fill="#0B0B0F" font-family="Sora, Inter, system-ui, sans-serif" font-size="${maskable ? 150 : 170}" font-weight="700" letter-spacing="4" text-anchor="middle" dominant-baseline="central">${initials}</text>
</svg>`;
}

export const Route = createFileRoute("/icons/icon.svg")({
  server: {
    handlers: {
      GET: async () =>
        new Response(iconSvg({ maskable: false }), {
          headers: {
            "content-type": "image/svg+xml; charset=utf-8",
            "cache-control": "public, max-age=86400",
          },
        }),
    },
  },
});