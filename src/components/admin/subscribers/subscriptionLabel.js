import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

/** "Active – Premium, Monthly", "Trial – Basic, Monthly (ends Nov 14, 2026)" or "None". */
export function subscriptionLabel(subscription) {
  if (!subscription) return t("subscribers.detail.subscription_none");
  const status = t(`billing.status.${subscription.status}`);
  const plan = subscription.plan?.name ?? "";
  const period = subscription.price?.period
    ? t(`billing.period.${subscription.price.period}`)
    : "";
  const detail = [plan, period].filter(Boolean).join(", ");
  const base = [status, detail].filter(Boolean).join(" – ");
  if (subscription.status === "trialing" && subscription.trial_end) {
    return `${base} (${t("subscribers.detail.trial_ends", {
      date: formatLocal(subscription.trial_end, { dateStyle: "medium" }),
    })})`;
  }
  return base;
}

export default subscriptionLabel;