import { createFileRoute } from "@tanstack/react-router";
import { DevicesTab } from "@/pages/subscriber/account/DevicesTab";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/account/devices")({
  head: () => pageMeta(t("account.tabs.devices"), t("account.devices.subtitle")),
  component: DevicesTab,
});