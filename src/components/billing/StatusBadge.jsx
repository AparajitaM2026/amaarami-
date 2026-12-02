import { Badge } from "@/components/ui/DsBadge";
import { t } from "@/i18n";

const VARIANTS = {
  trialing: "info",
  active: "success",
  past_due: "danger",
  grace: "warning",
  cancelled: "neutral",
  expired: "danger",
  none: "neutral",
};

/** The subscription status pill. */
export function StatusBadge({ status, className }) {
  const value = status ?? "none";
  return (
    <Badge variant={VARIANTS[value] ?? "neutral"} className={className}>
      {t(`billing.status.${value}`)}
    </Badge>
  );
}

export default StatusBadge;