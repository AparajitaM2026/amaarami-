import { createFileRoute } from "@tanstack/react-router";
import { CannedRepliesPage } from "@/pages/admin/support/CannedRepliesPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/subscribers/canned-replies")({
  head: () => pageMeta(t("admin.nav.canned_replies")),
  component: CannedRepliesPage,
});