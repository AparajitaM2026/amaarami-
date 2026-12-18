import { createFileRoute } from "@tanstack/react-router";
import { CheckoutSuccessPage } from "@/pages/subscriber/CheckoutSuccessPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/checkout/$planPriceId_/success")({
  ssr: false,
  head: () => pageMeta(t("billing.success.title")),
  component: CheckoutSuccessPage,
});