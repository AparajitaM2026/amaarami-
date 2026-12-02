import { createFileRoute } from "@tanstack/react-router";
import { SupportTicketsPage } from "@/pages/admin/support/SupportTicketsPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/subscribers/support-tickets")({
  head: () => pageMeta(t("admin.nav.support_tickets")),
  component: SupportTicketsPage,
});