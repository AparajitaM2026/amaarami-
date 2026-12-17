import { createFileRoute } from "@tanstack/react-router";
import { redirectWhenFree } from "@/config/access";
import { SimulatedPayPage } from "@/pages/dev/SimulatedPayPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/dev/pay/$checkoutId")({
  beforeLoad: redirectWhenFree,
  ssr: false,
  validateSearch: (search) => ({
    price: typeof search.price === "string" ? search.price : undefined,
    coupon: typeof search.coupon === "string" ? search.coupon : undefined,
  }),
  head: () => pageMeta(t("billing.pay.title")),
  component: SimulatedPayPage,
});