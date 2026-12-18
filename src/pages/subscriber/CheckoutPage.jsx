import { useState } from "react";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { usePlans } from "@/hooks/useBilling";
import { billingService } from "@/services/billingService";
import { formatMoney, formatPrice } from "@/domain/money";
import { formatTaxRate, isPlaceholderTax, taxFromInclusive } from "@/domain/tax";
import { t } from "@/i18n";

/** The code a campaign landing page stored for the checkout (offers are not on sale now). */
export const OFFER_CODE_KEY = "cinemavault.checkout.coupon";

/** Loads Razorpay's checkout script once. */
function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject(new Error(t("billing.pay_unavailable"))));
    script.onerror = () => reject(new Error(t("billing.pay_unavailable")));
    document.body.appendChild(script);
  });
}

/** /checkout/:planPriceId: the order summary, the terms and the payment. */
export function CheckoutPage() {
  const { planPriceId } = useParams({ strict: false });
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const plans = usePlans();
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState("");

  const finished = () => {
    queryClient.invalidateQueries();
    navigate({ to: "/checkout/$planPriceId/success", params: { planPriceId } });
  };

  const pay = useMutation({
    mutationFn: async () => {
      const order = await billingService.createCheckout(planPriceId);
      if (order.provider === "stripe") {
        window.location.assign(order.url);
        return "left";
      }
      const Razorpay = await loadRazorpay();
      return new Promise((resolve, reject) => {
        const widget = new Razorpay({
          key: order.key_id,
          order_id: order.order_id,
          amount: order.amount_minor,
          currency: order.currency,
          name: "AmaarAmi",
          description: order.description,
          prefill: order.prefill,
          theme: { color: "#F2A900" },
          handler: (answer) =>
            billingService
              .confirmCheckout({ provider: "razorpay", ...answer })
              .then(() => resolve("paid"), reject),
          modal: { ondismiss: () => resolve("closed") },
        });
        widget.on("payment.failed", (event) => reject(new Error(event?.error?.description || t("billing.failed.body"))));
        widget.open();
      });
    },
    onSuccess: (outcome) => {
      if (outcome === "paid") finished();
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

  const plan = (plans.data?.plans ?? []).find((row) => row.prices.some((price) => price.id === planPriceId));
  const price = plan?.prices.find((row) => row.id === planPriceId);
  if (!plan || !price) {
    return (
      <div className="page-x page-top mx-auto w-full max-w-2xl pb-16">
        <ErrorState message={t("billing.no_plans")} onRetry={plans.refetch} />
      </div>
    );
  }
  const canPay = Boolean(plans.data?.payments?.enabled);

  // Prices include tax: the tax is taken out of the price, never added on top.
  const total = Number(price.amount_minor);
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
      <h1 className="font-display text-[26px] font-semibold text-ink sm:text-d3">{t("billing.checkout.title")}</h1>
      <p className="mt-1 text-sm text-ink-muted">{t("billing.checkout.subtitle")}</p>

      <div className="mt-6 rounded-card border border-line bg-surface p-6">
        <h2 className="font-display text-[18px] font-semibold text-ink">{t("billing.checkout.summary")}</h2>
        <dl className="mt-4 space-y-3 text-sm">
          <div className="flex items-center justify-between gap-4">
            <dt className="text-ink-muted">{t("billing.checkout.plan")}</dt>
            <dd className="font-medium text-ink">{plan.name}</dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-ink-muted">{t("billing.checkout.ad_free_for")}</dt>
            <dd className="text-ink">{t(`billing.checkout.length.${price.period}`)}</dd>
          </div>
          <div className="border-t border-line pt-3">
            <div className="flex items-center justify-between gap-4">
              <dt className="font-medium text-ink">{t("billing.checkout.total")}</dt>
              <dd className="font-display text-[20px] font-semibold text-ink">{formatPrice(total, price.currency)}</dd>
            </div>
            {includedTaxNote ? <p className="mt-1 text-end text-[12px] text-ink-muted">({includedTaxNote})</p> : null}
          </div>
        </dl>

        <p className="mt-5 rounded-field bg-surface-elevated px-4 py-3 text-sm text-ink-muted">
          {t("billing.checkout.one_time")}
        </p>

        <label className="mt-5 flex items-start gap-2.5 text-sm text-ink-muted">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(event) => setAccepted(event.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-line bg-surface-elevated"
          />
          <span>
            {t("billing.checkout.terms_before")}{" "}
            <Link to="/legal/$docType" params={{ docType: "terms" }} className="underline underline-offset-2">
              {t("legal.types.terms")}
            </Link>
            ,{" "}
            <Link to="/legal/$docType" params={{ docType: "billing" }} className="underline underline-offset-2">
              {t("legal.types.billing")}
            </Link>{" "}
            {t("billing.checkout.terms_and")}{" "}
            <Link to="/legal/$docType" params={{ docType: "refund" }} className="underline underline-offset-2">
              {t("legal.types.refund")}
            </Link>
            .
          </span>
        </label>

        {!canPay ? (
          <p role="status" className="mt-3 text-sm text-warning">
            {t("billing.payments_soon")}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="mt-3 text-sm text-danger">
            {error}
          </p>
        ) : null}

        <div className="mt-5">
          <Button
            className="w-full"
            loading={pay.isPending}
            disabled={!accepted || !canPay}
            onClick={() => {
              setError("");
              pay.mutate();
            }}
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            {t("billing.checkout.pay", { amount: formatPrice(total, price.currency) })}
          </Button>
        </div>
      </div>

      <p className="mt-4 text-center text-sm text-ink-muted">
        <Link to="/plans" className="underline underline-offset-4 hover:text-ink">
          {t("billing.see_all_plans")}
        </Link>
      </p>
    </div>
  );
}

export default CheckoutPage;
