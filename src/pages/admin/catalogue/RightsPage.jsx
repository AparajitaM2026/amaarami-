import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { TabPanel, Tabs } from "@/components/ui/DsTabs";
import { Button } from "@/components/ui/DsButton";
import { DevBadge } from "@/components/ui/DsBadge";
import { useToast } from "@/components/ui/use-toast";
import { LicensorsTab } from "@/components/catalogue/rights/LicensorsTab";
import { LicenceWindowsTable } from "@/components/catalogue/rights/LicenceWindowsTable";
import { UnlicensedTab } from "@/components/catalogue/rights/UnlicensedTab";
import { useAccess } from "@/hooks/useAccess";
import { useEnvironment } from "@/hooks/useEnvironment";
import { useLicensors } from "@/hooks/useRights";
import { rightsService } from "@/services/rightsService";
import { t } from "@/i18n";

/** /admin/content/rights */
export function RightsPage() {
  const access = useAccess();
  const canEdit = access.can("rights", "edit");
  const licensors = useLicensors("");
  const environment = useEnvironment();
  const [running, setRunning] = useState(false);
  const { toast } = useToast();

  const runExpiryCheck = async () => {
    setRunning(true);
    try {
      const result = await rightsService.runExpiryCheck();
      toast({
        title: t("catalogue.rights.run_done", {
          messages: result?.messages_created ?? 0,
          titles: result?.unlicensed_published ?? 0,
        }),
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: t(`errors.${error?.code || "unknown"}`),
        description: error?.message || t("errors.generic"),
      });
    } finally {
      setRunning(false);
    }
  };

  const items = [
    { value: "licensors", label: t("catalogue.rights.tab_licensors") },
    { value: "windows", label: t("catalogue.rights.tab_windows") },
    { value: "unlicensed", label: t("catalogue.rights.tab_unlicensed") },
  ];

  return (
    <div>
      <PageHeader
        title={t("catalogue.rights.title")}
        subtitle={t("catalogue.rights.subtitle")}
        actions={
          environment.isProduction ? undefined : (
            <>
              <DevBadge />
              <Button
                size="sm"
                variant="secondary"
                loading={running}
                disabled={!canEdit}
                onClick={runExpiryCheck}
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                {t("catalogue.rights.run_check_now")}
              </Button>
            </>
          )
        }
      />
      <div className="mt-6">
        <Tabs defaultValue="licensors" items={items}>
          <TabPanel value="licensors">
            <LicensorsTab canEdit={canEdit} />
          </TabPanel>
          <TabPanel value="windows">
            <LicenceWindowsTable licensors={licensors.data?.items ?? []} canEdit={canEdit} />
          </TabPanel>
          <TabPanel value="unlicensed">
            <UnlicensedTab />
          </TabPanel>
        </Tabs>
      </div>
    </div>
  );
}

export default RightsPage;