import { useState } from "react";
import { Lock } from "lucide-react";
import { Badge } from "@/components/ui/DsBadge";
import { Button } from "@/components/ui/DsButton";
import { DataTable } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { QueryState } from "@/components/ui/QueryState";
import { Switch } from "@/components/ui/DsFields";
import { ProviderSettingsModal } from "@/components/admin/providers/ProviderSettingsModal";
import { useAccess } from "@/hooks/useAccess";
import { useAdminProviders } from "@/hooks/useAdminProviders";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { providerService } from "@/services/providerService";
import { t } from "@/i18n";

export function ProvidersPage() {
  const query = useAdminProviders();
  const access = useAccess();
  const canEdit = access.can("providers", "edit");
  const [editing, setEditing] = useState(null);

  const save = useServiceMutation(providerService.update, {
    successMessageKey: "admin.providers_page.saved",
    invalidateKeys: [["admin", "providers"]],
  });

  const toggle = (row, checked) =>
    save.mutate({
      capability: row.capability,
      is_enabled: checked,
      public_settings: row.public_settings ?? {},
    });

  const columns = [
    {
      key: "capability",
      header: t("admin.providers_page.capability"),
      render: (row) => <span className="font-mono text-[13px]">{row.capability}</span>,
    },
    {
      key: "provider_name",
      header: t("admin.providers_page.provider"),
      render: (row) => <span className="text-[13px]">{row.provider_name}</span>,
    },
    {
      key: "mode",
      header: t("admin.providers_page.mode"),
      render: (row) => (
        <span
          title={t("admin.providers_page.mode_tooltip")}
          className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-[12px] font-medium text-ink-muted"
        >
          <Lock className="h-3 w-3" aria-hidden="true" />
          {t("admin.providers_page.simulated")}
        </span>
      ),
    },
    {
      key: "is_enabled",
      header: t("admin.providers_page.enabled"),
      render: (row) =>
        canEdit ? (
          <Switch
            checked={row.is_enabled}
            onCheckedChange={(checked) => toggle(row, checked)}
            label={row.is_enabled ? t("common.on") : t("common.off")}
          />
        ) : (
          <Badge variant={row.is_enabled ? "success" : "neutral"}>
            {row.is_enabled ? t("common.on") : t("common.off")}
          </Badge>
        ),
    },
    {
      key: "settings",
      header: t("admin.providers_page.public_settings"),
      render: (row) => (
        <Badge>{Object.keys(row.public_settings ?? {}).length}</Badge>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "text-end",
      render: (row) =>
        canEdit ? (
          <Button variant="ghost" size="sm" onClick={() => setEditing(row)}>
            {t("admin.providers_page.edit_settings")}
          </Button>
        ) : null,
    },
  ];

  return (
    <div>
      <PageHeader
        title={t("admin.nav.providers")}
        subtitle={t("admin.providers_page.subtitle")}
      />

      <div className="mt-6">
        <QueryState
          query={query}
          isEmpty={(rows) => rows.length === 0}
          empty={{
            title: t("admin.providers_page.empty_title"),
            message: t("admin.providers_page.empty_message"),
          }}
        >
          {(data) => <DataTable columns={columns} rows={data.items} />}
        </QueryState>
      </div>

      <ProviderSettingsModal
        provider={editing}
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
      />
    </div>
  );
}

export default ProvidersPage;