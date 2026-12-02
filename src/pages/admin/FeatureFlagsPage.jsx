import { useState } from "react";
import { DataTable } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { QueryState } from "@/components/ui/QueryState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Switch } from "@/components/ui/DsFields";
import { MarketMultiSelect } from "@/components/admin/flags/MarketMultiSelect";
import { Badge } from "@/components/ui/DsBadge";
import { useAccess } from "@/hooks/useAccess";
import { useAdminFeatureFlags } from "@/hooks/useAdminFeatureFlags";
import { useAdminMarkets } from "@/hooks/useAdminMarkets";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { featureFlagService } from "@/services/featureFlagService";
import { t } from "@/i18n";

export function FeatureFlagsPage() {
  const query = useAdminFeatureFlags();
  const marketsQuery = useAdminMarkets();
  const marketCodes = (marketsQuery.data?.items ?? []).map((row) => row.code);
  const access = useAccess();
  const canEdit = access.can("feature_flags", "edit");
  const [pending, setPending] = useState(null);

  const save = useServiceMutation(featureFlagService.upsert, {
    successMessageKey: "admin.flags_page.saved",
    invalidateKeys: [
      ["admin", "feature-flags"],
      ["feature-flags"],
    ],
  });

  const columns = [
    {
      key: "key",
      header: t("admin.flags_page.key"),
      render: (row) => <span className="font-mono text-[13px]">{row.key}</span>,
    },
    {
      key: "description",
      header: t("admin.flags_page.description"),
      render: (row) => <span className="text-[13px] text-ink-muted">{row.description}</span>,
    },
    {
      key: "is_enabled",
      header: t("admin.flags_page.enabled"),
      render: (row) =>
        canEdit ? (
          <Switch
            checked={row.is_enabled}
            onCheckedChange={(checked) => setPending({ flag: row, patch: { is_enabled: checked } })}
            label={row.is_enabled ? t("common.on") : t("common.off")}
          />
        ) : (
          <Badge variant={row.is_enabled ? "success" : "neutral"}>
            {row.is_enabled ? t("common.on") : t("common.off")}
          </Badge>
        ),
    },
    {
      key: "markets",
      header: t("admin.flags_page.markets"),
      render: (row) =>
        canEdit ? (
          <MarketMultiSelect
            value={row.markets ?? []}
            markets={marketCodes}
            onChange={(markets) => setPending({ flag: row, patch: { markets } })}
          />
        ) : (
          <span className="text-[13px] text-ink-muted">
            {row.markets?.length ? row.markets.join(", ") : t("admin.flags_page.all_markets")}
          </span>
        ),
    },
  ];

  const confirmSave = async () => {
    const { flag, patch } = pending;
    await save.mutateAsync({
      key: flag.key,
      description: flag.description,
      is_enabled: patch.is_enabled ?? flag.is_enabled,
      markets: patch.markets ?? flag.markets ?? [],
    });
  };

  return (
    <div>
      <PageHeader
        title={t("admin.nav.feature_flags")}
        subtitle={t("admin.flags_page.subtitle")}
      />

      <div className="mt-6">
        <QueryState
          query={query}
          isEmpty={(rows) => rows.length === 0}
          empty={{ title: t("admin.flags_page.empty_title"), message: t("admin.flags_page.empty_message") }}
        >
          {(data) => <DataTable columns={columns} rows={data.items} />}
        </QueryState>
      </div>

      <ConfirmDialog
        open={Boolean(pending)}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
        title={t("admin.flags_page.confirm_title")}
        description={
          pending
            ? t("admin.flags_page.confirm_body", { key: pending.flag.key })
            : undefined
        }
        confirmLabel={t("common.save")}
        danger={false}
        onConfirm={confirmSave}
      />
    </div>
  );
}

export default FeatureFlagsPage;