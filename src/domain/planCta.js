import { t } from "@/i18n";

/**
 * The one call to action a plan card shows.
 *
 * A subscriber never checks out again: the card opens the change-plan flow,
 * which charges a prorated amount. A trial that has already been used is never
 * offered a second time, so the card simply asks to choose the plan.
 */
export function planCta({ isCurrent, isSubscriber, trialAvailable, trialDays }) {
  if (isCurrent) return { label: t("billing.your_plan"), disabled: true };
  if (isSubscriber) return { label: t("billing.switch_plan"), disabled: false };
  if (trialAvailable && Number(trialDays) > 0) {
    return { label: t("billing.start_trial"), disabled: false };
  }
  return { label: t("billing.choose_plan"), disabled: false };
}

export default planCta;