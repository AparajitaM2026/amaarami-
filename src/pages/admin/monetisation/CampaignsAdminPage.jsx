import { useState } from "react";
import { ExternalLink, Megaphone } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/DsButton";
import { Badge } from "@/components/ui/DsBadge";
import { Select } from "@/components/ui/DsFields";
import { DataTable } from "@/components/ui/DataTable";
import { CampaignEditorModal } from "@/components/admin/coupons/CampaignEditorModal";
import { useAdminCampaigns, useCampaignMutations } from "@/hooks/useCoupons";
import { useAccess } from "@/hooks/useAccess";
import { useToast } from "@/components/ui/use-toast";
import { CAMPAIGN_STATUS } from "@/domain/enums";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

const day = (value) => (value ? formatLocal(value, { dateStyle: "medium", timeStyle: null }) : "—");

const STATUS_VARIANT = { active: "success", paused: "warning", ended: "danger", draft: "neutral" };

/** /admin/monetisation/campaigns — offer campaigns and their landing pages. */
export function CampaignsAdminPage() {
  const access = useAccess();
  const canEdit = access.can("campaigns", "edit") || access.can("campaigns", "create");
  const { toast } = useToast();
  const [filters, setFilters] = useState({});
  const [editing, setEditing] = useState(null);
  const [editorOpen, setEditorOpen] = useState(false);

  const query = useAdminCampaigns(filters);
  const { save, changeStatus } = useCampaignMutations();
  const rows = query.data?.items ?? [];

  const columns = [
    {
      key: "name",
      header: t("campaigns.name"),
      render: (row) => <span className="font-medium text-ink">{row.name}</span>,
    },
    {
      key: "campaign_type",
      header: t("campaigns.type"),
      render: (row) => t(`campaigns.type_name.${row.campaign_type}`),
    },
    {
      key: "landing_slug",
      header: t("campaigns.landing"),
      render: (row) => (
        <a
          href={`/offer/${row.landing_slug}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-brand underline underline-offset-4"
        >
          /offer/{row.landing_slug}
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      ),
    },
    {
      key: "status",
      header: t("campaigns.status"),
      render: (row) => (
        <Badge variant={STATUS_VARIANT[row.status] ?? "neutral"}>
          {t(`campaigns.status_name.${row.status}`)}
        </Badge>
      ),
    },
    { key: "coupon_count", header: t("campaigns.codes"), render: (row) => row.coupon_count ?? 0 },
    { key: "starts_at", header: t("campaigns.starts"), render: (row) => day(row.starts_at) },
    { key: "ends_at", header: t("campaigns.ends"), render: (row) => day(row.ends_at) },
    {
      key: "actions",
      header: "",
      className: "text-end",
      render: (row) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            size="sm"
            variant="ghost"
            disabled={!canEdit}
            onClick={() => {
              setEditing(row);
              setEditorOpen(true);
            }}
          >
            {t("common.edit")}
          </Button>
          <div className="w-32">
            <Select
              value={row.status}
              disabled={!canEdit}
              onValueChange={(value) =>
                changeStatus.mutate(
                  { id: row.id, status: value },
                  { onSuccess: () => toast({ title: t("campaigns.saved") }) },
                )
              }
              options={CAMPAIGN_STATUS.map((value) => ({
                value,
                label: t(`campaigns.status_name.${value}`),
              }))}
            />
          </div>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title={t("campaigns.title")}
        subtitle={t("campaigns.subtitle")}
        actions={
          <Button
            size="sm"
            disabled={!canEdit}
            onClick={() => {
              setEditing(null);
              setEditorOpen(true);
            }}
          >
            <Megaphone className="h-4 w-4" aria-hidden="true" />
            {t("campaigns.new")}
          </Button>
        }
      />

      <div className="mt-5 flex flex-wrap items-end gap-3">
        <div className="w-44">
          <Select
            value={filters.status ?? ""}
            onValueChange={(value) => setFilters((current) => ({ ...current, status: value }))}
            options={[
              { value: "", label: t("campaigns.any_status") },
              ...CAMPAIGN_STATUS.map((value) => ({
                value,
                label: t(`campaigns.status_name.${value}`),
              })),
            ]}
          />
        </div>
      </div>

      <div className="mt-4">
        <DataTable
          columns={columns}
          rows={rows}
          loading={query.isPending}
          error={query.isError ? query.error?.message : null}
          onRetry={query.refetch}
          emptyTitle={t("campaigns.empty")}
          emptyMessage={t("campaigns.empty_body")}
        />
      </div>

      <CampaignEditorModal
        open={editorOpen}
        onOpenChange={setEditorOpen}
        campaign={editing}
        busy={save.isPending}
        onSave={async (payload) => {
          await save.mutateAsync(payload);
          setEditorOpen(false);
          toast({ title: t("campaigns.saved") });
        }}
      />
    </div>
  );
}

export default CampaignsAdminPage;