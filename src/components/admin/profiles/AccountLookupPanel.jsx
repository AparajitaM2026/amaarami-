import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { Badge } from "@/components/ui/DsBadge";
import { Button } from "@/components/ui/DsButton";
import { Input } from "@/components/ui/DsFields";
import { DataTable } from "@/components/ui/DataTable";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { ActiveStreamsSection } from "@/components/admin/profiles/ActiveStreamsSection";
import { accountService } from "@/services/accountService";
import { t } from "@/i18n";

/** Support lookup: one account's profiles and what is playing now. */
export function AccountLookupPanel() {
  const [email, setEmail] = useState("");

  const lookup = useMutation({ mutationFn: (value) => accountService.lookupByEmail(value) });

  const profileColumns = [
    { key: "name", header: t("admin.profiles_devices_page.name"), render: (row) => row.name },
    {
      key: "is_kids",
      header: t("admin.profiles_devices_page.kids"),
      render: (row) => <Badge variant={row.is_kids ? "info" : "neutral"}>{row.is_kids ? t("common.yes") : t("common.no")}</Badge>,
    },
    {
      key: "pin",
      header: t("admin.profiles_devices_page.pin"),
      render: (row) => <Badge variant={row.pin_set ? "success" : "neutral"}>{row.pin_set ? t("common.on") : t("common.off")}</Badge>,
    },
    {
      key: "deleted",
      header: t("admin.profiles_devices_page.status"),
      render: (row) => (
        <Badge variant={row.deleted_at ? "danger" : "success"}>
          {row.deleted_at ? t("admin.profiles_devices_page.removed") : t("admin.profiles_devices_page.active")}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (email.trim()) lookup.mutate(email.trim());
        }}
        className="flex flex-wrap items-end gap-3"
      >
        <div className="min-w-[240px] flex-1 space-y-1.5">
          <span className="text-[12px] font-medium uppercase tracking-[0.06em] text-ink-muted">
            {t("admin.profiles_devices_page.email")}
          </span>
          <Input
            type="email"
            value={email}
            required
            placeholder="name@example.com"
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <Button type="submit" size="sm" loading={lookup.isPending}>
          <Search className="h-4 w-4" aria-hidden="true" />
          {t("admin.profiles_devices_page.lookup_action")}
        </Button>
      </form>

      {lookup.isError ? (
        <ErrorState
          message={lookup.error?.message || t("admin.profiles_devices_page.not_found")}
          onRetry={() => lookup.mutate(email.trim())}
        />
      ) : null}

      {!lookup.data && !lookup.isPending && !lookup.isError ? (
        <EmptyState
          icon={Search}
          title={t("admin.profiles_devices_page.lookup")}
          message={t("admin.profiles_devices_page.lookup_help")}
        />
      ) : null}

      {lookup.data ? (
        <>
          <div>
            <h2 className="font-display text-[15px] font-semibold text-ink">
              {t("admin.profiles_devices_page.profiles")} · {lookup.data.user?.email}
            </h2>
            <div className="mt-3">
              <DataTable columns={profileColumns} rows={lookup.data.profiles ?? []} />
            </div>
          </div>
          <ActiveStreamsSection accountId={lookup.data.account?.id} />
        </>
      ) : null}
    </div>
  );
}

export default AccountLookupPanel;