import { Card } from "@/components/ui/card";
import { LicenceWindowsTable } from "@/components/catalogue/rights/LicenceWindowsTable";
import { AvailabilityTester } from "@/components/catalogue/rights/AvailabilityTester";
import { useLicensors } from "@/hooks/useRights";
import { t } from "@/i18n";

/** The Rights tab of the title editor. */
export function RightsTab({ title, canEdit }) {
  const licensors = useLicensors("");

  return (
    <div className="space-y-4">
      <Card className="rounded-card border-line bg-surface p-4">
        <h3 className="mb-3 font-display text-sm font-semibold text-ink">
          {t("catalogue.rights.tab_windows")}
        </h3>
        <LicenceWindowsTable
          titleId={title.id}
          licensors={licensors.data?.items ?? []}
          canEdit={canEdit}
        />
      </Card>
      <AvailabilityTester titleId={title.id} />
    </div>
  );
}

export default RightsTab;