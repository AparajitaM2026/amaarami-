import { useState } from "react";
import { Play } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/DsButton";
import { DevBadge } from "@/components/ui/DsBadge";
import { Tabs, TabPanel } from "@/components/ui/DsTabs";
import { ModuleForbidden } from "@/components/admin/NoAccessPage";
import { TemplatesPanel } from "@/components/admin/notifications/TemplatesPanel";
import { BroadcastsPanel } from "@/components/admin/notifications/BroadcastsPanel";
import { DeliveryLogPanel } from "@/components/admin/notifications/DeliveryLogPanel";
import { useRunDailyJobs } from "@/hooks/useNotificationAdmin";
import { useAccess } from "@/hooks/useAccess";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

/** /admin/engagement/notifications — templates, broadcasts and the delivery log. */
export function NotificationsPage() {
  const access = useAccess();
  const runJobs = useRunDailyJobs();
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const tabs = [
    ...(access.can("templates", "view") ? [{ value: "templates", label: t("adminNotif.tab.templates") }] : []),
    ...(access.can("broadcasts", "view") ? [{ value: "broadcasts", label: t("adminNotif.tab.broadcasts") }] : []),
    ...(access.can("broadcasts", "view") ? [{ value: "log", label: t("adminNotif.tab.log") }] : []),
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("adminNotif.title")}
        subtitle={t("adminNotif.subtitle")}
        actions={
          access.isSuperAdmin ? (
            <div className="flex flex-wrap items-center gap-2">
              <DevBadge />
              <Button
                size="sm"
                variant="secondary"
                loading={runJobs.isPending}
                onClick={async () => {
                  setError("");
                  try {
                    setResult(await runJobs.mutateAsync());
                  } catch (jobError) {
                    setError(jobError?.message ?? "");
                  }
                }}
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                {t("adminNotif.run_jobs")}
              </Button>
            </div>
          ) : null
        }
      />

      {result ? (
        <div className="rounded-card border border-line bg-surface p-3 text-[13px] text-ink-muted">
          <p className="text-ink">
            {t("adminNotif.run_jobs_done", {
              at: formatLocal(result.ran_at, { dateStyle: "medium", timeStyle: "short" }),
            })}
          </p>
          <p className="mt-1">
            {t("adminNotif.run_jobs_counts", {
              trials: result.trials ?? 0,
              renewals: result.renewals ?? 0,
              closed: result.closed_tickets ?? 0,
              overdue: result.overdue_tickets ?? 0,
              broadcasts: result.broadcasts ?? 0,
            })}
          </p>
        </div>
      ) : null}
      {error ? <p className="text-[13px] text-danger">{error}</p> : null}

      {tabs.length === 0 ? (
        <ModuleForbidden module="templates" />
      ) : (
        <Tabs defaultValue={tabs[0].value} items={tabs}>
          <TabPanel value="templates" className="text-ink">
            <TemplatesPanel />
          </TabPanel>
          <TabPanel value="broadcasts" className="text-ink">
            <BroadcastsPanel />
          </TabPanel>
          <TabPanel value="log" className="text-ink">
            <DeliveryLogPanel />
          </TabPanel>
        </Tabs>
      )}
    </div>
  );
}

export default NotificationsPage;