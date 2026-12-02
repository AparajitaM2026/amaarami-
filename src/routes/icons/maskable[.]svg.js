import { createFileRoute } from "@tanstack/react-router";
import { brand } from "@/config/brand";

/** The maskable variant: same mark, artwork inside the safe zone. */
function maskableSvg() {
  const initials =
    brand.wordmark
      .split(/\s+/)
      .map((word) => word[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || brand.app_name.slice(0, 2).toUpperCase();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="${brand.app_name}">
  <rect width="512" height="512" fill="#0B0B0F"/>
  <rect x="104" y="104" width="304" height="304" rx="64" fill="#F2A900"/>
  <text x="256" y="256" fill="#0B0B0F" font-family="Sora, Inter, system-ui, sans-serif" font-size="132" font-weight="700" letter-spacing="4" text-anchor="middle" dominant-baseline="central">${initials}</text>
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