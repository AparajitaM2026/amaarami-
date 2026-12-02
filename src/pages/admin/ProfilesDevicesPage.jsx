import { PageHeader } from "@/components/ui/PageHeader";
import { Tabs, TabPanel } from "@/components/ui/DsTabs";
import { AccountLookupPanel } from "@/components/admin/profiles/AccountLookupPanel";
import { AvatarsTab } from "@/components/admin/profiles/AvatarsTab";
import { t } from "@/i18n";

/** /admin/subscribers/profiles-devices — account lookup and the avatar library. */
export function ProfilesDevicesPage() {
  return (
    <div>
      <PageHeader
        title={t("admin.nav.profiles_devices")}
        subtitle={t("admin.profiles_devices_page.subtitle")}
      />

      <div className="mt-6">
        <Tabs
          defaultValue="accounts"
          items={[
            { value: "accounts", label: t("admin.profiles_devices_page.accounts_tab") },
            { value: "avatars", label: t("admin.profiles_devices_page.avatars_tab") },
          ]}
        >
          <TabPanel value="accounts">
            <AccountLookupPanel />
          </TabPanel>
          <TabPanel value="avatars">
            <AvatarsTab />
          </TabPanel>
        </Tabs>
      </div>
    </div>
  );
}

export default ProfilesDevicesPage;