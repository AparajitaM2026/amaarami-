import { createFileRoute } from "@tanstack/react-router";
import { SettingsPage } from "@/pages/admin/SettingsPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/system/settings")({
  head: () => pageMeta(t("admin.nav.settings")),
  component: SettingsPage,
});