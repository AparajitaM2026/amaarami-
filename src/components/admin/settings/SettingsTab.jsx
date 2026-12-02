import { useState } from "react";
import { Plus, Settings2 } from "lucide-react";
import { Badge } from "@/components/ui/DsBadge";
import { Button } from "@/components/ui/DsButton";
import { DataTable } from "@/components/ui/DataTable";
import { QueryState } from "@/components/ui/QueryState";
import { SettingFormModal } from "@/components/admin/settings/SettingFormModal";
import { useAccess } from "@/hooks/useAccess";
import { useAdminSettings } from "@/hooks/useAdminSettings";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { settingsService } from "@/services/settingsService";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

/** Any value_type (string, number, boolean, json) renders as safe text. */
function formatSettingValue(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

/** Settings → every SystemSetting row. */
export function SettingsTab() {
  const query = useAdminSettings();
  const access = useAccess();
  const canEdit = access.can("settings", "edit");
  const [editing, setEditing] = useState(null);

  const seed = useServiceMutation(settingsService.seedDefaults, {
    successMessageKey: "admin.settings_page.defaults_loaded",
    invalidateKeys: [
      ["admin", "settings"],
      ["settings", "public"],
      ["system", "health"],
    ],
  });

  const columns = [
    {
      key: "key",
      header: t("admin.settings_page.key"),
      render: (row) => <span className="font-mono text-[13px]">{row.key}</span>,
    },
    {
      key: "value",
      header: t("admin.settings_page.value"),
      render: (row) => {
        const preview = formatSettingValue(row.value);
        return (
          <span title={preview} className="block max-w-[260px] truncate font-mono text-[12px] text-ink-muted">
            {preview}
          </span>
        );
      },
    },
    {
      key: "value_type",
      header: t("admin.settings_page.type"),
      render: (row) => <Badge>{row.value_type}</Badge>,
    },
    {
      key: "is_public",
      header: t("admin.settings_page.public"),
      render: (row) =>
        row.is_public ? (
          <Badge variant="success">{t("common.yes")}</Badge>
        ) : (
          <Badge>{t("common.no")}</Badge>
        ),
    },
    {
      key: "updated",
      header: t("admin.settings_page.updated"),
      render: (row) => (
        <span className="whitespace-nowrap text-[12px] text-ink-muted">
          {formatLocal(row.updated_date)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "text-end",
      render: (row) =>
        canEdit ? (
          <Button variant="ghost" size="sm" onClick={() => setEditing(row)}>
            {t("common.edit")}
          </Button>
        ) : null,
    },
  ];

  return (
    <div>
      <div className="mb-4 flex justify-end gap-2">
        {access.can("settings", "create") ? (
          <Button size="sm" variant="secondary" loading={seed.isPending} onClick={() => seed.mutate()}>
            {t("admin.settings_page.load_defaults")}
          </Button>
        ) : null}
        {canEdit ? (
          <Button size="sm" onClick={() => setEditing({})}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t("admin.settings_page.new")}
          </Button>
        ) : null}
      </div>

      <QueryState
        query={query}
        isEmpty={(rows) => rows.length === 0}
        empty={{
          icon: Settings2,
          title: t("admin.settings_page.empty_title"),
          message: t("admin.settings_page.empty_message"),
          action: access.can("settings", "create") ? (
            <Button size="sm" loading={seed.isPending} onClick={() => seed.mutate()}>
              {t("admin.settings_page.load_defaults")}
            </Button>
          ) : null,
        }}
      >
        {(data) => <DataTable columns={columns} rows={data.items} />}
      </QueryState>

      <SettingFormModal
        setting={editing}
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
      />
    </div>
  );
}

export default SettingsTab;