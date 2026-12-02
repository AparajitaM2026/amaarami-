import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";

/**
 * POST /api/cron/jobs-daily
 *
 * The nightly job the "Daily jobs" workflow calls at 02:00 UTC. The business
 * rule lives in the jobs_runDaily backend function; this route only forwards
 * the call, and refuses any signed-in caller who is not an app admin.
 */
export const Route = createFileRoute("/api/cron/jobs-daily")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ context, request }) => {
        const base44 = context.getBase44();
        const body = await request.json().catch(() => ({}));
        if (context.user && context.user.role !== "admin") {
          return Response.json(
            { ok: false, error: { code: "forbidden", message: "Admins only." } },
            { status: 403 },
          );
        }
        const response = await base44.asServiceRole.functions.invoke("jobs_runDaily", {
          scope: String(body?.scope ?? "all"),
        });
        const payload = response?.data ?? response;
        return Response.json(payload ?? { ok: true }, { headers: { "cache-control": "no-store" } });
      },
    },
  },
});