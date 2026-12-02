import { createFileRoute } from "@tanstack/react-router";
import { OfflinePage } from "@/pages/OfflinePage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/offline")({
  head: () => pageMeta(t("offline.title")),
  component: OfflinePage,
});