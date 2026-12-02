import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/States";
import { Inbox } from "lucide-react";
import { t } from "@/i18n";

/**
 * Placeholder page for a subscriber route that is built in a later step.
 * Always shows its page header and an empty state, never a blank screen.
 */
export function PlaceholderPage({ titleKey, subtitleKey, subtitle, icon = Inbox, actions }) {
  return (
    <div className="page-x page-top mx-auto w-full max-w-content pb-16">
      <PageHeader
        title={t(titleKey)}
        subtitle={subtitle || (subtitleKey ? t(subtitleKey) : undefined)}
        actions={actions}
      />
      <div className="mt-8">
        <EmptyState icon={icon} title={t("common.empty_title")} message={t("common.later_step")} />
      </div>
    </div>
  );
}

export default PlaceholderPage;