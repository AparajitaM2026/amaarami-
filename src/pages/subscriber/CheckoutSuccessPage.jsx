import { Link } from "@tanstack/react-router";
import { CheckCircle2 } from "lucide-react";
import { useMySubscription } from "@/hooks/useBilling";
import { formatLocal } from "@/domain/dates";
import { formatMoney } from "@/domain/money";
import { t } from "@/i18n";

/** /checkout/:planPriceId/success — "You're all set" with the next billing date. */
export function CheckoutSuccessPage() {
  const mine = useMySubscription();
  const subscription = mine.data?.subscription;
  const plan = subscription?.plan;
  const price = subscription?.price;
  const next = subscription?.trial_end || subscription?.current_period_end;

  return (
    <div className="page-x page-top mx-auto w-full max-w-xl pb-16 text-center">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success/15 text-success">
        <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
      </span>
      <h1 className="mt-4 font-display text-d3 font-semibold text-ink">
        {t("billing.success.title")}
      </h1>
      <p className="mt-2 text-sm text-ink-muted sm:text-base">{t("billing.success.body")}</p>

      {subscription ? (
        <div className="mt-6 rounded-card border border-line bg-surface p-5 text-start">
          <div className="flex items-center justify-between gap-4 text-sm">
            <span className="text-ink-muted">{t("billing.checkout.plan")}</span>
            <span className="font-medium text-ink">{plan?.name ?? "—"}</span>
          </div>
          {next ? (
            <div className="mt-3 flex items-center justify-between gap-4 text-sm">
              <span className="text-ink-muted">
                {subscription.status === "trialing"
                  ? t("billing.checkout.trial_ends")
                  : t("billing.tab.next_billing")}
              </span>
              <span className="text-ink">
                {formatLocal(next, { dateStyle: "long", timeStyle: null })}
                {price ? ` · ${formatMoney(price.amount_minor, price.currency)}` : ""}
              </span>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          to="/"
          className="inline-flex h-11 items-center rounded-field bg-brand px-5 text-sm font-medium text-brand-on"
        >
          {t("billing.success.go_home")}
        </Link>
        <Link
          to="/account/billing"
          className="inline-flex h-11 items-center rounded-field border border-line bg-surface-elevated px-5 text-sm text-ink"
        >
          {t("billing.success.view_billing")}
        </Link>
      </div>
    </div>
  );
}

export default CheckoutSuccessPage;