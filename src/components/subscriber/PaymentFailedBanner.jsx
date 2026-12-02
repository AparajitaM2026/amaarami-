import { AlertTriangle } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useMySubscription } from "@/hooks/useBilling";
import { t } from "@/i18n";

/** The banner every subscriber page shows while a payment is past due or in grace. */
export function PaymentFailedBanner() {
  const mine = useMySubscription();
  const entitlement = mine.data?.entitlement;
  if (!entitlement?.payment_failed) return null;

  return (
    <div
      role="status"
      className="border-b border-warning/30 bg-warning/10 px-4 py-2.5 text-sm text-warning sm:px-8 md:px-14"
    >
      <div className="mx-auto flex max-w-content flex-wrap items-center gap-x-3 gap-y-1">
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="font-medium">{t("billing.failed_banner.title")}.</span>
        <span className="text-ink-muted">
          {entitlement.status === "grace"
            ? t("billing.failed_banner.grace")
            : t("billing.failed_banner.body")}
        </span>
        <Link
          to="/account/billing"
          className="ms-auto shrink-0 rounded-full border border-warning/50 px-3 py-1 text-[12px] font-medium hover:bg-warning/15"
        >
          {t("billing.failed_banner.cta")}
        </Link>
      </div>
    </div>
  );
}

export default PaymentFailedBanner;