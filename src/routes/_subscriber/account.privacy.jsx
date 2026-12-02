import { createFileRoute } from "@tanstack/react-router";
import { PrivacyTab } from "@/pages/subscriber/account/PrivacyTab";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/account/privacy")({
  head: () => pageMeta(t("account.tabs.privacy"), t("account.privacy.subtitle")),
  component: PrivacyTab,
});