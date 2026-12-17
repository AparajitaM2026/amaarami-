import { createFileRoute } from "@tanstack/react-router";
import { redirectWhenFree } from "@/config/access";
import { CheckoutFailedPage } from "@/pages/subscriber/CheckoutFailedPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/checkout/$planPriceId_/failed")({
  beforeLoad: redirectWhenFree,
  ssr: false,
  head: () => pageMeta(t("billing.failed.title")),
  component: CheckoutFailedPage,
});