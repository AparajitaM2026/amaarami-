import { createFileRoute } from "@tanstack/react-router";
import { redirectWhenFree } from "@/config/access";
import { CheckoutPage } from "@/pages/subscriber/CheckoutPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/checkout/$planPriceId")({
  beforeLoad: redirectWhenFree,
  ssr: false,
  head: () => pageMeta(t("billing.checkout.title"), t("billing.checkout.subtitle")),
  component: CheckoutPage,
});