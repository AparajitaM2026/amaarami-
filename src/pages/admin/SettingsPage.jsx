import { PageHeader } from "@/components/ui/PageHeader";
import { Tabs, TabPanel } from "@/components/ui/DsTabs";
import { SettingsTab } from "@/components/admin/settings/SettingsTab";
import { MarketsTab } from "@/components/admin/settings/MarketsTab";
import { LegalDocumentsTab } from "@/components/admin/settings/LegalDocumentsTab";
import { FREE_ACCESS } from "@/config/access";
import { t } from "@/i18n";

/** /admin/system/settings — site settings and legal documents. */
export function SettingsPage() {
  return (
    <div>
      <PageHeader
        title={t("admin.nav.settings")}
        subtitle={t("admin.settings_page.subtitle")}
      />

      <div className="mt-6">
        <Tabs
          defaultValue="settings"
          items={[
            { value: "settings", label: t("admin.tabs.settings") },
            ...(FREE_ACCESS ? [] : [{ value: "markets", label: t("admin.tabs.markets") }]),
            { value: "legal", label: t("admin.tabs.legal") },
          ]}
        >
          <TabPanel value="settings">
            <SettingsTab />
          </TabPanel>
          <TabPanel value="markets">
            <MarketsTab />
          </TabPanel>
          <TabPanel value="legal">
            <LegalDocumentsTab />
          </TabPanel>
        </Tabs>
      </div>
    </div>
  );
}

export default SettingsPage;