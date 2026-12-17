import { createFileRoute } from "@tanstack/react-router";
import { redirectWhenFree } from "@/config/access";
import { BillingTab } from "@/pages/subscriber/account/BillingTab";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/account/billing")({
  beforeLoad: redirectWhenFree,
  head: () => pageMeta(t("account.tabs.billing"), t("pages.account_billing.subtitle")),
  component: BillingTab,
});