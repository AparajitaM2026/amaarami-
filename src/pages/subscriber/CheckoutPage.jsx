import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { PromoCodeField, coverageLabel, couponLabel, couponReason } from "@/components/billing/PromoCodeField";
import { usePlans } from "@/hooks/useBilling";
import { billingService } from "@/services/billingService";
import { formatLocal } from "@/domain/dates";
import { formatMoney, formatPrice } from "@/domain/money";
import { formatTaxRate, isPlaceholderTax, taxFromInclusive } from "@/domain/tax";
import { t } from "@/i18n";

/** The code a campaign landing page stored before sending the visitor here. */
export const OFFER_CODE_KEY = "cinemavault.checkout.coupon";

function addDays(days) {
  return new Date(Date.now() + Number(days || 0) * 24 * 60 * 60 * 1000).toISOString();
}

/** /checkout/:planPriceId — the order summary, promo code, terms and payment. */
export function CheckoutPage() {
  const { planPriceId } = useParams({ strict: false });
  const navigate = useNavigate();
  const plans = usePlans();
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState("");
  const [applied, setApplied] = useState(null);
  const [promoError, setPromoError] = useState("");

  // An account that already has a subscription never reaches checkout: it goes
  // straight to the Billing tab with the Change plan dialog open.
  const current = plans.data?.current ?? null;
  const hasSubscription = Boolean(current?.subscription) && Boolean(current?.entitlement?.is_entitled);
  useEffect(() => {
    if (hasSubscription) {
      navigate({ to: "/account/billing", search: { change: 1 } });
    }
  }, [hasSubscription, navigate]);

  const preview = useMutation({
    mutationFn: (code) => billingService.previewCoupon({ code, plan_price_id: planPriceId }),
    onSuccess: (data) => {
      if (data.valid) {
        setApplied(data);
        setPromoError("");
        if (typeof window !== "undefined") window.sessionStorage.setItem(OFFER_CODE_KEY, data.code);
      } else {
        setApplied(null);
        setPromoError(couponReason(data.reason_code, data.reason));
      }
    },
    onError: (failure) => setPromoError(failure?.message ?? t("errors.unknown")),
  });

  // A code carried over from an offer page is applied once the plan is known.
  useEffect(() => {
    if (applied || preview.isPending) return;
    if (typeof window === "undefined") return;
    const stored = window.sessionStorage.getItem(OFFER_CODE_KEY);
    if (stored) preview.mutate(stored);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const checkout = useMutation({
    mutationFn: () => billingService.createCheckout(planPriceId, applied?.code ?? ""),
    onSuccess: (data) => {
      navigate({
        to: "/dev/pay/$checkoutId",
        params: { checkoutId: data.checkout_id },
        search: { price: data.plan_price_id, coupon: applied?.code || undefined },
      });
    },
    onError: (failure) => setError(failure?.message ?? t("errors.unknown")),
  });

  if (plans.isPending) {
    return (
      <div className="page-x page-top mx-auto w-full max-w-2xl pb-16">
        <Skeleton className="h-80 w-full rounded-card" />
      </div>
    );
  }
  if (plans.isError) {
    return (
      <div className="page-x page-top mx-auto w-full max-w-2xl pb-16">
        <ErrorState message={plans.error?.message} onRetry={plans.refetch} />
      </div>
    );
  }

  const plan = (plans.data?.plans ?? []).find((row) =>
    row.prices.some((price) => price.id === planPriceId),
  );
  const price = plan?.prices.find((row) => row.id === planPriceId);
  if (!plan || !price) {
    return (
      <div className="page-x page-top mx-auto w-full max-w-2xl pb-16">
        <ErrorState message={t("billing.no_plans")} onRetry={plans.refetch} />
      </div>
    );
  }

  // A trial is offered only while the account still has one — plans_listForMe
  // answers that, so a used trial never shows "Nothing due today".
  const trialAvailable = plans.data?.trial_available !== false;
  const trialEnd = trialAvailable && price.trial_days > 0 ? addDays(price.trial_days) : "";
  const firstCharge = trialEnd || new Date().toISOString();

  // The discount reduces the tax-inclusive price; tax is taken out of what is
  // actually charged, never added on top.
  const original = Number(price.amount_minor);
  const discount = applied?.valid ? Number(applied.discount_minor ?? 0) : 0;
  const total = Math.max(0, original - discount);
  const dueToday = trialEnd ? 0 : total;

  const tax = plans.data?.tax_note;
  const includedTax = isPlaceholderTax(tax) ? 0 : taxFromInclusive(total, tax?.rate_bps);
  const includedTaxNote =
    includedTax > 0
      ? t("billing.checkout.included_tax", {
          amount: formatMoney(includedTax, price.currency),
          tax: String(tax.tax_name).trim(),
          rate: formatTaxRate(tax.rate_bps),
        })
      : "";

  return (
    <div className="page-x page-top mx-auto w-full max-w-2xl pb-16">
      <h1 className="font-display text-[26px] font-semibold text-ink sm:text-d3">
        {t("billing.checkout.title")}
      </h1>
      <p className="mt-1 text-sm text-ink-muted">{t("billing.checkout.subtitle")}</p>

      <div className="mt-6 rounded-card border border-line bg-surface p-6">
        <h2 className="font-display text-[18px] font-semibold text-ink">
          {t("billing.checkout.summary")}
        </h2>
        <dl className="mt-4 space-y-3 text-sm">
          <div className="flex items-center justify-between gap-4">
            <dt className="text-ink-muted">{t("billing.checkout.plan")}</dt>
            <dd className="font-medium text-ink">{plan.name}</dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-ink-muted">{t("billing.checkout.period")}</dt>
            <dd className="text-ink">{t(`billing.period.${price.period}`)}</dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-ink-muted">{t("billing.checkout.price")}</dt>
            <dd className="text-ink">{formatMoney(original, price.currency)}</dd>
          </div>
          {discount > 0 ? (
            <div className="flex items-center justify-between gap-4">
              <dt className="text-ink-muted">
                {t("billing.checkout.discount", { code: applied.code })}
              </dt>
              <dd className="text-success">−{formatMoney(discount, price.currency)}</dd>
            </div>
          ) : null}
          {trialEnd ? (
            <>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-ink-muted">{t("billing.checkout.trial_ends")}</dt>
                <dd className="text-ink">
                  {formatLocal(trialEnd, { dateStyle: "medium", timeStyle: null })}
                </dd>
              </div>
              <div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-ink-muted">{t("billing.checkout.first_charge")}</dt>
                  <dd className="text-ink">
                    {formatLocal(firstCharge, { dateStyle: "medium", timeStyle: null })} ·{" "}
                    {formatMoney(total, price.currency)}
                  </dd>
                </div>
                {includedTaxNote ? (
                  <p className="mt-1 text-end text-[12px] text-ink-muted">({includedTaxNote})</p>
                ) : null}
              </div>
            </>
          ) : null}
          <div className="border-t border-line pt-3">
            <div className="flex items-center justify-between gap-4">
              <dt className="font-medium text-ink">{t("billing.checkout.due_today")}</dt>
              <dd className="font-display text-[20px] font-semibold text-ink">
                {dueToday === 0
                  ? t("billing.checkout.free_today")
                  : formatPrice(dueToday, price.currency)}
              </dd>
            </div>
            {includedTaxNote && dueToday > 0 ? (
              <p className="mt-1 text-end text-[12px] text-ink-muted">({includedTaxNote})</p>
            ) : null}
          </div>
        </dl>

        <div className="mt-5">
          <PromoCodeField
            applied={applied}
            busy={preview.isPending}
            error={promoError}
            onApply={(code) => preview.mutate(code)}
            onRemove={() => {
              setApplied(null);
              setPromoError("");
              if (typeof window !== "undefined") window.sessionStorage.removeItem(OFFER_CODE_KEY);
            }}
          />
          {applied ? (
            <p className="mt-2 text-[12px] text-ink-muted">
              {couponLabel(applied)} · {coverageLabel(applied)}
            </p>
          ) : null}
        </div>

        <label className="mt-5 flex items-start gap-2.5 text-sm text-ink-muted">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(event) => setAccepted(event.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-line bg-surface-elevated"
          />
          <span>{t("billing.checkout.terms")}</span>
        </label>

        {error ? (
          <p role="alert" className="mt-3 text-sm text-danger">
            {error}
          </p>
        ) : null}

        <div className="mt-5">
          <Button
            className="w-full"
            loading={checkout.isPending}
            disabled={!accepted}
            onClick={() => {
              setError("");
              if (!accepted) {
                setError(t("billing.checkout.terms_required"));
                return;
              }
              checkout.mutate();
            }}
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            {t("billing.checkout.continue")}
          </Button>
        </div>
      </div>

      <p className="mt-4 text-center text-sm text-ink-muted">
        <Link to="/plans" className="underline underline-offset-4 hover:text-ink">
          {t("billing.invoice.back")}
        </Link>
      </p>
    </div>
  );
}

export default CheckoutPage;