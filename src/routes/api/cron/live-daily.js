import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";

/**
 * POST /api/cron/live-daily
 *
 * Called by the "Daily jobs" workflow at 02:00 UTC: contract notices at 30 and
 * 7 days, auto-suspend after contract_end (audited), and guide cleanup. The
 * business rule lives in the live_dailyMaintenance backend function.
 */
export const Route = createFileRoute("/api/cron/live-daily")({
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
        const response = await context
          .getBase44()
          .asServiceRole.functions.invoke("live_dailyMaintenance", {});
        const payload = response?.data ?? response;
        return Response.json(payload ?? { ok: true }, { headers: { "cache-control": "no-store" } });
      },
    },
  },
});