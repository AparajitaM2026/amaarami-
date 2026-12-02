import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";

/**
 * POST /api/cron/analytics-snapshot
 *
 * The nightly analytics job the "Analytics daily snapshot" workflow calls at
 * 00:30 UTC. The business rule lives in the analytics_buildDailySnapshot
 * backend function; this route only forwards the call with service-role access,
 * and refuses any signed-in caller who is not an app admin.
 */
export const Route = createFileRoute("/api/cron/analytics-snapshot")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ context, request }) => {
        const base44 = context.getBase44();
        const body = await request.json().catch(() => ({}));
        const scheduled = !context.user;
        if (!scheduled && context.user?.role !== "admin") {
          return Response.json(
            { ok: false, error: { code: "forbidden", message: "Admins only." } },
            { status: 403 },
          );
        }
        const response = await base44.asServiceRole.functions.invoke("analytics_buildDailySnapshot", {
          days: Number(body?.days ?? 1),
          ...(body?.date ? { date: String(body.date) } : {}),
        });
        const payload = response?.data ?? response;
        return Response.json(payload ?? { ok: true }, { headers: { "cache-control": "no-store" } });
      },
    },
  },
});