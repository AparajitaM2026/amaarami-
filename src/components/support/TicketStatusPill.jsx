import { Badge } from "@/components/ui/DsBadge";
import { t } from "@/i18n";

const VARIANTS = {
  open: "info",
  pending_customer: "warning",
  pending_internal: "neutral",
  resolved: "success",
  closed: "neutral",
};

/** One status badge, labelled the same in the list and on the ticket. */
export function TicketStatusPill({ status }) {
  return <Badge variant={VARIANTS[status] ?? "neutral"}>{t(`support.status.${status}`)}</Badge>;
}

export default TicketStatusPill;