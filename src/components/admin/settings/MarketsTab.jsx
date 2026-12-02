import { useState } from "react";
import { Plus } from "lucide-react";
import { Badge } from "@/components/ui/DsBadge";
import { Button } from "@/components/ui/DsButton";
import { DataTable } from "@/components/ui/DataTable";
import { QueryState } from "@/components/ui/QueryState";
import { MarketEditorModal } from "@/components/admin/settings/MarketEditorModal";
import { useAccess } from "@/hooks/useAccess";
import { useAdminMarkets } from "@/hooks/useAdminMarkets";
import { t } from "@/i18n";

/** Settings → Markets: the pricing regions a country can resolve to. */
export function MarketsTab() {
  const access = useAccess();
  const canEdit = access.can("settings", "edit");
  const query = useAdminMarkets();
  const [editing, setEditing] = useState(null);

  const columns = [
    {
      key: "code",
      header: t("admin.markets_page.code"),
      render: (row) => <span className="font-mono text-[13px]">{row.code}</span>,
    },
    { key: "name", header: t("admin.markets_page.name"), render: (row) => row.name },
    { key: "currency", header: t("admin.markets_page.currency"), render: (row) => row.currency },
    {
      key: "billing",
      header: t("admin.markets_page.billing"),
      render: (row) => (
        <span className="text-[13px] text-ink-muted">{row.billing_entity_name ?? "—"}</span>
      ),
    },
    {
      key: "countries",
      header: t("admin.markets_page.countries"),
      render: (row) => row.country_count ?? 0,
    },
    {
      key: "is_default",
      header: t("admin.markets_page.default"),
      render: (row) =>
        row.is_default ? (
          <Badge variant="info">{t("common.yes")}</Badge>
        ) : (
          <span className="text-ink-subtle">—</span>
        ),
    },
    {
      key: "is_active",
      header: t("admin.markets_page.active"),
      render: (row) => (
        <Badge variant={row.is_active !== false ? "success" : "neutral"}>
          {row.is_active !== false ? t("common.on") : t("common.off")}
        </Badge>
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
      {canEdit ? (
        <div className="mb-4 flex justify-end">
          <Button size="sm" onClick={() => setEditing({})}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t("admin.markets_page.new")}
          </Button>
        </div>
      ) : null}

      <QueryState
        query={query}
        isEmpty={(rows) => rows.length === 0}
        empty={{
          title: t("admin.markets_page.empty_title"),
          message: t("admin.markets_page.empty_message"),
        }}
      >
        {(data) => <DataTable columns={columns} rows={data.items} />}
      </QueryState>

      <MarketEditorModal
        market={editing}
        billingEntities={query.data?.billing_entities ?? []}
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
      />
    </div>
  );
}

export default MarketsTab;