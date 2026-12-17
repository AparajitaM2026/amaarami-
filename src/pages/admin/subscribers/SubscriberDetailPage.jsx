import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, LogOut, UserCheck, UserX } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/DsButton";
import { Tabs, TabPanel } from "@/components/ui/DsTabs";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { ErrorState } from "@/components/ui/States";
import { useToast } from "@/components/ui/use-toast";
import {
  OverviewPanel,
  ProfilesPanel,
  DataRequestsPanel,
} from "@/components/admin/subscribers/SubscriberOverviewTab";
import { ActivityPanel, NotesPanel } from "@/components/admin/subscribers/SubscriberActivityTab";
import { AccountActionDialog } from "@/components/admin/subscribers/AccountActionDialog";
import { SubscriberSupportTab } from "@/components/admin/subscribers/SubscriberSupportTab";
import {
  useAddAccountNote,
  useAdminSubscriber,
  useSubscriberAction,
} from "@/hooks/useAdminSubscribers";
import { useAccess } from "@/hooks/useAccess";
import { t } from "@/i18n";

/** /admin/subscribers/subscribers/:accountId — every tab support needs. */
export function SubscriberDetailPage({ accountId }) {
  const access = useAccess();
  const { toast } = useToast();
  const query = useAdminSubscriber(accountId);
  const action = useSubscriberAction(accountId);
  const note = useAddAccountNote(accountId);
  const [dialog, setDialog] = useState({ open: false, action: "suspend" });

  const canEdit = access.can("subscribers", "edit");
  // Suspend and reactivate are approval-level, exactly as the backend enforces.
  const canApprove = access.can("subscribers", "approve");

  if (query.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full rounded-card" />
      </div>
    );
  }
  if (query.isError) {
    return <ErrorState message={query.error?.message} onRetry={query.refetch} />;
  }

  const data = query.data;
  const suspended = data.account.status === "suspended";

  return (
    <div>
      <Link
        to="/admin/subscribers/subscribers"
        className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t("subscribers.detail.back")}
      </Link>

      <PageHeader
        title={data.user.name || data.user.email || data.account.id}
        subtitle={data.user.email}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={suspended ? "primary" : "danger"}
              disabled={!canApprove}
              onClick={() => setDialog({ open: true, action: suspended ? "reactivate" : "suspend" })}
            >
              {suspended ? (
                <UserCheck className="h-4 w-4" aria-hidden="true" />
              ) : (
                <UserX className="h-4 w-4" aria-hidden="true" />
              )}
              {suspended ? t("subscribers.action.reactivate") : t("subscribers.action.suspend")}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={!canEdit}
              onClick={() => setDialog({ open: true, action: "sign_out_all" })}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              {t("subscribers.action.sign_out_all")}
            </Button>
          </div>
        }
      />

      {suspended ? (
        <p className="mt-4 rounded-field border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">
          {t("subscribers.account.suspended_note")}
        </p>
      ) : null}

      <Tabs
        defaultValue="overview"
        className="mt-6"
        items={[
          { value: "overview", label: t("subscribers.tab.overview") },
          { value: "profiles", label: t("subscribers.tab.profiles") },
          { value: "activity", label: t("subscribers.tab.activity") },
          { value: "notes", label: t("subscribers.tab.notes") },
          { value: "support", label: t("subscribers.tab.support") },
          { value: "requests", label: t("subscribers.tab.data_requests") },
        ]}
      >
        <TabPanel value="overview">
          <OverviewPanel data={data} />
        </TabPanel>
        <TabPanel value="profiles">
          <ProfilesPanel profiles={data.profiles} />
        </TabPanel>
        <TabPanel value="activity">
          <ActivityPanel activity={data.activity} />
        </TabPanel>
        <TabPanel value="notes">
          <NotesPanel
            notes={data.notes}
            canEdit={canEdit}
            busy={note.isPending}
            onAdd={async (body) => {
              await note.mutateAsync(body);
            }}
          />
        </TabPanel>
        <TabPanel value="support">
          <SubscriberSupportTab accountId={data.account.id} />
        </TabPanel>
        <TabPanel value="requests">
          <DataRequestsPanel requests={data.data_requests} />
        </TabPanel>
      </Tabs>

      <AccountActionDialog
        open={dialog.open}
        onOpenChange={(open) => setDialog((current) => ({ ...current, open }))}
        action={dialog.action}
        count={1}
        busy={action.isPending}
        onConfirm={async (reason) => {
          const done = dialog.action;
          await action.mutateAsync({ action: done, reason });
          setDialog({ open: false, action: done });
          toast({ title: t("subscribers.action.done", { count: 1 }) });
        }}
      />
    </div>
  );
}

export default SubscriberDetailPage;