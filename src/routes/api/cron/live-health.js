import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";

/**
 * POST /api/cron/live-health
 *
 * The 15-minute sweep the "Live health check" workflow calls. live_healthCheck
 * already checks every active channel when it is given no channel id, and owns
 * the notify-once and recovery rules; this route only forwards the call and
 * refuses any signed-in caller who is not an app admin.
 */
export const Route = createFileRoute("/api/cron/live-health")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ context }) => {
        if (context.user && context.user.role !== "admin") {
          return Response.json(
            { ok: false, error: { code: "forbidden", message: "Admins only." } },
            { status: 403 },
          );
        }
        const response = await context.getBase44().asServiceRole.functions.invoke("live_healthCheck", {});
        const payload = response?.data ?? response;
        return Response.json(payload ?? { ok: true }, { headers: { "cache-control": "no-store" } });
      },
    },
  },
});