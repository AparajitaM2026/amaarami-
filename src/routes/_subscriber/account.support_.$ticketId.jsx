import { createFileRoute } from "@tanstack/react-router";
import { MyTicketPage } from "@/pages/subscriber/account/MyTicketPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

function TicketRoute() {
  const { ticketId } = Route.useParams();
  return <MyTicketPage ticketId={ticketId} />;
}

export const Route = createFileRoute("/_subscriber/account/support_/$ticketId")({
  head: () => pageMeta(t("support.title")),
  component: TicketRoute,
});