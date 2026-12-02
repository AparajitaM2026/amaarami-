import { createFileRoute } from "@tanstack/react-router";
import { SupportTicketDetailPage } from "@/pages/admin/support/SupportTicketDetailPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/subscribers/support-tickets_/$ticketId")({
  head: () => pageMeta(t("admin.nav.support_tickets")),
  component: SupportTicketRoute,
});

function SupportTicketRoute() {
  const { ticketId } = Route.useParams();
  return <SupportTicketDetailPage ticketId={ticketId} />;
}