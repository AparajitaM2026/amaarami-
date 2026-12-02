import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";

/**
 * POST /api/cron/broadcast-dispatch
 *
 * The 15-minute pass the "Broadcast dispatch" workflow runs: everything the
 * nightly job does for broadcasts only, so a scheduled announcement goes out
 * within a quarter of an hour of its time. Delivery itself is idempotent.
 */
export const Route = createFileRoute("/api/cron/broadcast-dispatch")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ context }) => {
        const base44 = context.getBase44();
        if (context.user && context.user.role !== "admin") {
          return Response.json(
            { ok: false, error: { code: "forbidden", message: "Admins only." } },
            { status: 403 },
          );
        }
        const response = await base44.asServiceRole.functions.invoke("jobs_runDaily", {
          scope: "broadcasts",
        });
        const payload = response?.data ?? response;
        return Response.json(payload ?? { ok: true }, { headers: { "cache-control": "no-store" } });
      },
    },
  },
});