import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { EmptyState } from "@/components/ui/States";
import { PageHeader } from "@/components/ui/PageHeader";
import { QueryState } from "@/components/ui/QueryState";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { TabPanel, Tabs } from "@/components/ui/DsTabs";
import { RolesTab } from "@/components/admin/staff/RolesTab";
import { StaffTab } from "@/components/admin/staff/StaffTab";
import { useRoles, ROLES_KEY } from "@/hooks/useRoles";
import { ACCESS_KEY } from "@/hooks/useAccess";
import { STAFF_KEY } from "@/hooks/useStaff";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { accessService } from "@/services/accessService";
import { useAuth } from "@/lib/AuthContext";
import { t } from "@/i18n";

/** /admin/system/staff-roles — roles and the people who hold them. */
export function StaffRolesPage() {
  const [tab, setTab] = useState("roles");
  const query = useRoles();
  const { user } = useAuth();
  const isOwner = user?.role === "admin";

  const bootstrap = useServiceMutation(accessService.bootstrap, {
    successMessageKey: "admin.roles_page.setup_done",
    invalidateKeys: [ROLES_KEY, STAFF_KEY, ACCESS_KEY],
  });

  const rows = Array.isArray(query.data?.items) ? query.data.items : [];

  return (
    <div>
      <PageHeader
        title={t("admin.nav.staff_roles")}
        subtitle={t("admin.roles_page.subtitle")}
      />

      <div className="mt-6">
        {query.isError ? (
          <QueryState query={query}>{() => null}</QueryState>
        ) : query.isPending ? (
          <Skeleton className="h-64 w-full" />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title={t("admin.roles_page.empty_title")}
            message={t("admin.roles_page.empty_message")}
            action={
              isOwner ? (
                <Button size="sm" loading={bootstrap.isPending} onClick={() => bootstrap.mutate()}>
                  {t("admin.roles_page.setup_roles")}
                </Button>
              ) : null
            }
          />
        ) : (
          <QueryState query={query}>
            {() => (
              <Tabs
                value={tab}
                onValueChange={setTab}
                items={[
                  { value: "roles", label: t("admin.roles_page.tab_roles") },
                  { value: "staff", label: t("admin.roles_page.tab_staff") },
                ]}
              >
                <TabPanel value="roles">
                  <RolesTab />
                </TabPanel>
                <TabPanel value="staff">
                  <StaffTab roles={rows} />
                </TabPanel>
              </Tabs>
            )}
          </QueryState>
        )}
      </div>
    </div>
  );
}

export default StaffRolesPage;