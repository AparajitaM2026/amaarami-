// Base44 managed file: error-capture v1. Keep it as it is, and keep it as `main` in wrangler.jsonc; Base44
// replaces it with newer versions. The Worker's entry: TanStack Start's default one, which also reports a
// page's loader and beforeLoad errors to Base44. What a visitor gets back is unchanged.
import { createStartHandler, defaultStreamHandler } from "@tanstack/react-start/server";
import { recordRouteError } from "@/lib/error-capture.server";

// Runs once the router has loaded the page.
const handler = createStartHandler(async (ctx) => {
  for (const match of ctx.router.state.matches) {
    if (match.status === "error") recordRouteError(ctx.request, match.error, match.routeId);
  }
  const isNotFoundRoute =
    ctx.router.state.statusCode === 404 ||
    ctx.router.state.matches.some(
      (m) => m.routeId === "/$" || m.routeId === "/_subscriber/404" || m.status === "notFound",
    );
  const res = await defaultStreamHandler(ctx);
  if (isNotFoundRoute && res.status !== 404) {
    return new Response(res.body, {
      status: 404,
      statusText: "Not Found",
      headers: res.headers,
    });
  }
  return res;
});

export default { fetch: handler };
