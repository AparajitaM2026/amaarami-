import { createFileRoute } from "@tanstack/react-router";
import { MyListPage } from "@/pages/subscriber/MyListPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/my-list")({
  head: () => pageMeta(t("pages.my_list.title"), t("pages.my_list.subtitle")),
  component: MyListPage,
});