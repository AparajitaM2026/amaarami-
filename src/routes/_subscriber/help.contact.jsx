import { createFileRoute } from "@tanstack/react-router";
import { HelpContactPage } from "@/pages/subscriber/HelpContactPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/help/contact")({
  head: () => pageMeta(t("help.contact.title")),
  component: HelpContactPage,
});