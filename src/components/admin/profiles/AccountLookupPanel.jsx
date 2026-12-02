import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { Badge } from "@/components/ui/DsBadge";
import { Button } from "@/components/ui/DsButton";
import { Input } from "@/components/ui/DsFields";
import { DataTable } from "@/components/ui/DataTable";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { ActiveStreamsSection } from "@/components/admin/profiles/ActiveStreamsSection";
import { useAccess } from "@/hooks/useAccess";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { accountService } from "@/services/accountService";
import { deviceService } from "@/services/deviceService";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

/** Support lookup: one account's profiles and devices, with device revoke. */
export function AccountLookupPanel() {
  const access = useAccess();
  const canEdit = access.can("profiles_devices", "edit");
  const [email, setEmail] = useState("");

  const lookup = useMutation({ mutationFn: (value) => accountService.lookupByEmail(value) });
  const revoke = useServiceMutation(deviceService.revokeForAdmin);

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

  const deviceColumns = [
    { key: "device_name", header: t("admin.profiles_devices_page.device"), render: (row) => row.device_name || row.device_key },
    { key: "device_type", header: t("admin.profiles_devices_page.type"), render: (row) => row.device_type || "—" },
    {
      key: "status",
      header: t("admin.profiles_devices_page.status"),
      render: (row) => (
        <Badge variant={row.status === "revoked" ? "danger" : "success"}>{row.status}</Badge>
      ),
    },
    {
      key: "last_seen_at",
      header: t("account.devices.last_seen"),
      render: (row) => (
        <span className="whitespace-nowrap text-[12px] text-ink-muted">{formatLocal(row.last_seen_at)}</span>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "text-end",
      render: (row) =>
        canEdit && row.status === "active" ? (
          <Button variant="ghost" size="sm" className="text-danger" onClick={() => revoke.mutate(row.id)}>
            {t("account.devices.revoke")}
          </Button>
        ) : null,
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
          <div>
            <h2 className="font-display text-[15px] font-semibold text-ink">
              {t("admin.profiles_devices_page.devices")}
            </h2>
            <div className="mt-3">
              <DataTable columns={deviceColumns} rows={lookup.data.devices ?? []} />
            </div>
          </div>
          <ActiveStreamsSection accountId={lookup.data.account?.id} />
        </>
      ) : null}
    </div>
  );
}

export default AccountLookupPanel;