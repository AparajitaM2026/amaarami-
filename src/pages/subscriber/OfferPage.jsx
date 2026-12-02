import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { ErrorState } from "@/components/ui/States";
import { Badge } from "@/components/ui/DsBadge";
import { OFFER_CODE_KEY } from "@/pages/subscriber/CheckoutPage";
import { usePlans } from "@/hooks/useBilling";
import { offerService } from "@/services/offerService";
import { formatPrice } from "@/domain/money";
import { brand } from "@/config/brand";
import { t } from "@/i18n";

const PERIOD_MONTHS = { monthly: 1, quarterly: 3, annual: 12 };

/** The discounted total for one price under one coupon. */
function discounted(amountMinor, coupon) {
  if (!coupon) return amountMinor;
  if (coupon.coupon_type === "percent") {
    return Math.max(0, Math.round(amountMinor - (amountMinor * Number(coupon.value)) / 100));
  }
  if (coupon.coupon_type === "fixed") {
    return Math.max(0, amountMinor - Math.round(Number(coupon.value)));
  }
  return amountMinor;
}

/** /offer/:slug — the public landing page for an offer campaign. */
export function OfferPage({ slug }) {
  const offer = useQuery({
    queryKey: ["offer", slug],
    queryFn: () => offerService.landing(slug),
    enabled: Boolean(slug),
    retry: false,
  });
  const plans = usePlans();
  const campaign = offer.data?.campaign ?? null;
  const coupon = offer.data?.coupons?.[0] ?? null;
  const ended = offer.data ? !offer.data.found || offer.data.ended : false;

  // Carry the code to checkout, so the visitor never retypes it.
  useEffect(() => {
    if (coupon?.code && typeof window !== "undefined") {
      window.sessionStorage.setItem(OFFER_CODE_KEY, coupon.code);
    }
  }, [coupon?.code]);

  if (offer.isPending) {
    return (
      <div className="page-x mx-auto w-full max-w-5xl pb-16 pt-16">
        <Skeleton className="h-64 w-full rounded-card" />
      </div>
    );
  }

  if (offer.isError) {
    return (
      <div className="page-x mx-auto w-full max-w-3xl pb-16 pt-16">
        <ErrorState message={offer.error?.message} onRetry={offer.refetch} />
      </div>
    );
  }

  const eligible = coupon?.plan_ids ?? [];
  const rows = (plans.data?.plans ?? []).filter(
    (plan) => !eligible.length || eligible.includes(plan.code),
  );

  return (
    <div className="min-h-screen bg-background">
      <header className="page-x flex items-center justify-between py-5">
        <Link to="/" className="font-display text-[18px] font-semibold text-ink">
          {brand.wordmark}
        </Link>
        <Link to="/login" className="text-sm text-ink-muted hover:text-ink">
          {t("offer.sign_in")}
        </Link>
      </header>

      <section className="page-x mx-auto w-full max-w-5xl pb-14 pt-4">
        <div className="rounded-card border border-line bg-surface p-8 text-center">
          <Badge variant="info">{t(`campaigns.type_name.${campaign?.campaign_type ?? "promotion"}`)}</Badge>
          <h1 className="mt-4 font-display text-d2 font-semibold text-ink">
            {campaign?.headline || campaign?.name || t("offer.fallback_title")}
          </h1>
          {campaign?.description ? (
            <p className="mx-auto mt-3 max-w-2xl text-body-lg text-ink-muted">{campaign.description}</p>
          ) : null}
          {coupon?.code && !ended ? (
            <div className="mt-5 inline-flex items-center gap-2 rounded-field border border-success/40 bg-success/10 px-3 py-1.5 text-sm text-success">
              <Check className="h-4 w-4" aria-hidden="true" />
              {t("offer.code_applied", { code: coupon.code })}
            </div>
          ) : null}
        </div>

        {ended ? (
          <div className="mt-8 rounded-card border border-line bg-surface p-8 text-center">
            <h2 className="font-display text-d4 text-ink">{t("offer.ended_title")}</h2>
            <p className="mt-2 text-sm text-ink-muted">{t("offer.ended_body")}</p>
            <Link
              to="/plans"
              className="mt-5 inline-flex h-11 items-center justify-center rounded-field bg-brand px-5 text-sm font-medium text-brand-on"
            >
              {t("offer.see_plans")}
            </Link>
          </div>
        ) : (
          <>
            <h2 className="mt-9 font-display text-d4 text-ink">{t("offer.plans_title")}</h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {rows.map((plan) => {
                const price =
                  (plan.prices ?? []).find((row) => row.period === "monthly") ?? (plan.prices ?? [])[0];
                if (!price) return null;
                const total = discounted(price.amount_minor, coupon);
                const months = PERIOD_MONTHS[price.period] ?? 1;
                return (
                  <div key={plan.id} className="rounded-card border border-line bg-surface p-5">
                    <h3 className="font-display text-[18px] font-semibold text-ink">{plan.name}</h3>
                    <p className="mt-1 text-[12px] text-ink-muted">{plan.description}</p>
                    <div className="mt-4 flex flex-wrap items-end gap-2">
                      <span className="font-display text-d3 font-semibold text-ink">
                        {formatPrice(total, price.currency)}
                      </span>
                      {total !== price.amount_minor ? (
                        <span className="pb-1 text-sm text-ink-subtle line-through">
                          {formatPrice(price.amount_minor, price.currency)}
                        </span>
                      ) : null}
                      <span className="pb-1 text-sm text-ink-muted">
                        {months === 1
                          ? t("billing.per_month")
                          : t("billing.monthly_equivalent", {
                              amount: formatPrice(Math.round(total / months), price.currency),
                            })}
                      </span>
                    </div>
                    <Link
                      to="/plans"
                      className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-field bg-brand text-sm font-medium text-brand-on"
                    >
                      {t("offer.choose_plan")}
                    </Link>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

export default OfferPage;