import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";

/**
 * POST /api/cron/shorts-daily
 *
 * Called by the "Daily jobs" workflow: rolls yesterday's ShortEvent rows into
 * ShortDailyStat, refreshes the Short counters and drops events older than 90
 * days. The business rule lives in the shorts_dailyStats backend function.
 */
export const Route = createFileRoute("/api/cron/shorts-daily")({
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
          .asServiceRole.functions.invoke("shorts_dailyStats", {});
        const payload = response?.data ?? response;
        return Response.json(payload ?? { ok: true }, { headers: { "cache-control": "no-store" } });
      },
    },
  },
});