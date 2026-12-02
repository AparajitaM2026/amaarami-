import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";

/**
 * POST /api/cron/licence-expiry-check
 *
 * The daily rights job the "Licence expiry check" workflow calls. The business
 * rule lives in the licence_expiryCheck backend function; this route only
 * forwards the call with service-role access, and refuses non-admins.
 */
export const Route = createFileRoute("/api/cron/licence-expiry-check")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ context }) => {
        if (context.user?.role !== "admin") {
          return Response.json(
            { ok: false, error: { code: "forbidden", message: "Admins only." } },
            { status: 403 },
          );
        }
        const base44 = context.getBase44();
        const response = await base44.asServiceRole.functions.invoke("licence_expiryCheck", {});
        const payload = response?.data ?? response;
        return Response.json(payload ?? { ok: true }, { headers: { "cache-control": "no-store" } });
      },
    },
  },
});