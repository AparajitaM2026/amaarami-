import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";

/**
 * POST /api/cron/content-publish-due
 *
 * The publishing job the "Publish scheduled titles" workflow calls every 15
 * minutes. The business rule lives in the content_publishDue backend function;
 * this route only forwards the call with service-role access, and refuses any
 * caller who is not an app admin.
 */
export const Route = createFileRoute("/api/cron/content-publish-due")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ context }) => {
        if (context.user?.role !== "admin") {
          return Response.json({ ok: false, error: { code: "forbidden", message: "Admins only." } }, { status: 403 });
        }
        const base44 = context.getBase44();
        const response = await base44.asServiceRole.functions.invoke("content_publishDue", {});
        const payload = response?.data ?? response;
        return Response.json(payload ?? { ok: true }, { headers: { "cache-control": "no-store" } });
      },
    },
  },
});