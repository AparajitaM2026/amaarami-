import { createFileRoute } from "@tanstack/react-router";
import { UnsubscribePage } from "@/pages/UnsubscribePage";

function UnsubscribeRoute() {
  const { token } = Route.useSearch();
  return <UnsubscribePage token={token ?? ""} />;
}

export const Route = createFileRoute("/unsubscribe")({
  // The token is optional so /unsubscribe without one explains the problem
  // instead of redirecting.
  validateSearch: (search) => ({ token: typeof search.token === "string" ? search.token : undefined }),
  head: () => ({ meta: [{ title: "Unsubscribe" }, { name: "robots", content: "noindex" }] }),
  component: UnsubscribeRoute,
});