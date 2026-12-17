import { createFileRoute } from "@tanstack/react-router";
import { redirectWhenFree } from "@/config/access";
import { CheckoutSuccessPage } from "@/pages/subscriber/CheckoutSuccessPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/checkout/$planPriceId_/success")({
  beforeLoad: redirectWhenFree,
  ssr: false,
  head: () => pageMeta(t("billing.success.title")),
  component: CheckoutSuccessPage,
});