import { CalendarClock, Layers, Tag } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { StatusBadge } from "@/components/billing/StatusBadge";
import { couponLabel } from "@/components/billing/PromoCodeField";
import { formatLocal } from "@/domain/dates";
import { formatPrice } from "@/domain/money";
import { t } from "@/i18n";

function formatDay(value) {
  return value ? formatLocal(value, { dateStyle: "long", timeStyle: null }) : "—";
}

/** "20% off · 2 payments left" — the discount still reducing this subscription. */
function discountText(discount) {
  if (!discount) return "";
  const label = couponLabel(discount);
  const cycles = Number(discount.cycles_remaining);
  if (cycles === -1) return `${label} · ${t("billing.discount.every_payment")}`;
  if (cycles <= 0) return label;
  return `${label} · ${t("billing.discount.payments_left", { count: cycles })}`;
}

/** The current plan card on the Billing tab. */
export function SubscriptionCard({
  subscription,
  onChangePlan,
  onCancel,
  onReactivate,
  busy,
  taxLabel = "",
  discount = null,
}) {
  if (!subscription) {
    return (
      <section className="rounded-card border border-line bg-surface p-5">
        <h2 className="font-display text-[18px] font-semibold text-ink">
          {t("billing.tab.current_plan")}
        </h2>
        <p className="mt-2 text-sm text-ink-muted">{t("billing.status.none")}</p>
      </section>
    );
  }

  const plan = subscription.plan;
  const price = subscription.price;
  const isTrial = subscription.status === "trialing";
  const endsAt = isTrial ? subscription.trial_end : subscription.current_period_end;
  const canReactivate = subscription.cancel_at_period_end;

  return (
    <section className="rounded-card border border-line bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[12px] uppercase tracking-[0.08em] text-ink-subtle">
            {t("billing.tab.current_plan")}
          </p>
          <h2 className="mt-1 flex items-center gap-2 font-display text-[22px] font-semibold text-ink">
            <Layers className="h-5 w-5 text-brand" aria-hidden="true" />
            {plan?.name ?? "—"}
          </h2>
        </div>
        <StatusBadge status={subscription.status} />
      </div>

      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-ink-muted">
            {isTrial ? t("billing.tab.trial_ends") : t("billing.tab.next_billing")}
          </dt>
          <dd className="mt-0.5 flex items-center gap-1.5 text-ink">
            <CalendarClock className="h-4 w-4 text-ink-subtle" aria-hidden="true" />
            {formatDay(endsAt)}
          </dd>
        </div>
        <div>
          <dt className="text-ink-muted">{t("billing.checkout.price")}</dt>
          <dd className="mt-0.5 text-ink">
            {price
              ? `${formatPrice(price.amount_minor, price.currency)} ${t(
                  `billing.per_period.${price.period}`,
                )}${taxLabel ? ` · ${taxLabel}` : ""}`
              : "—"}
          </dd>
        </div>
        {discount ? (
          <div className="sm:col-span-2">
            <p className="flex items-center gap-1.5 text-sm text-success">
              <Tag className="h-4 w-4" aria-hidden="true" />
              {discountText(discount)}
            </p>
          </div>
        ) : null}
        {subscription.cancel_at_period_end ? (
          <div className="sm:col-span-2">
            <p className="text-sm text-warning">
              {t("billing.tab.cancels_on", { date: formatDay(subscription.current_period_end) })}
            </p>
          </div>
        ) : null}
      </dl>

      <div className="mt-5 flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={onChangePlan} disabled={busy}>
          {t("billing.tab.change_plan")}
        </Button>
        {canReactivate ? (
          <Button size="sm" onClick={onReactivate} loading={busy}>
            {t("billing.tab.reactivate")}
          </Button>
        ) : (
          <Button variant="ghost" size="sm" onClick={onCancel} disabled={busy}>
            {t("billing.tab.cancel")}
          </Button>
        )}
      </div>
    </section>
  );
}

export default SubscriptionCard;