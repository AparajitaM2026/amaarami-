import { PackageOpen } from "lucide-react";
import { EmptyState } from "@/components/ui/States";
import { t } from "@/i18n";

/** Body shown by an admin module that is built in a later step. */
export function ModulePlaceholder() {
  return (
    <EmptyState
      icon={PackageOpen}
      title={t("common.empty_title")}
      message={t("common.later_step")}
    />
  );
}

export default ModulePlaceholder;