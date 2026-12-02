import { createFileRoute } from "@tanstack/react-router";
import { DevMailboxPage } from "@/pages/admin/DevMailboxPage";
import { DevOnly } from "@/components/dev/DevOnly";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/system/dev-mailbox")({
  head: () => pageMeta(t("admin.nav.dev_mailbox")),
  component: () => (
    <DevOnly>
      <DevMailboxPage />
    </DevOnly>
  ),
});