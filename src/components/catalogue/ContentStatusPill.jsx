import { Badge } from "@/components/ui/DsBadge";
import { t } from "@/i18n";

/** The colour and label of every content status, in one place. */
const VARIANTS = {
  draft: "neutral",
  in_review: "warning",
  approved: "info",
  scheduled: "info",
  published: "success",
  unpublished: "danger",
  archived: "neutral",
};

export function ContentStatusPill({ status, className }) {
  const key = String(status ?? "draft");
  return (
    <Badge variant={VARIANTS[key] ?? "neutral"} className={className}>
      {t(`catalogue.status.${key}`)}
    </Badge>
  );
}

export default ContentStatusPill;