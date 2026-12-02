import { useState } from "react";
import { Copy, Plus, Ticket } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/DsButton";
import { Badge } from "@/components/ui/DsBadge";
import { Input, Select } from "@/components/ui/DsFields";
import { DataTable } from "@/components/ui/DataTable";
import { Modal } from "@/components/ui/DsModal";
import { CouponEditorModal } from "@/components/admin/coupons/CouponEditorModal";
import { useAdminCampaigns, useAdminCoupons, useCouponMutations } from "@/hooks/useCoupons";
import { useAccess } from "@/hooks/useAccess";
import { useToast } from "@/components/ui/use-toast";
import { COUPON_TYPE } from "@/domain/enums";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

const day = (value) => (value ? formatLocal(value, { dateStyle: "medium", timeStyle: null }) : "—");

/** /admin/monetisation/coupons — discount codes, bulk codes and usage. */
export function CouponsAdminPage() {
  const access = useAccess();
  const canEdit = access.can("coupons", "edit") || access.can("coupons", "create");
  const { toast } = useToast();
  const [filters, setFilters] = useState({});
  const [editing, setEditing] = useState(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulk, setBulk] = useState({ prefix: "", count: 10, value: 10, coupon_type: "percent" });
  const [created, setCreated] = useState([]);

  const query = useAdminCoupons(filters);
  const campaigns = useAdminCampaigns();
  const { save, deactivate, bulk: bulkMutation } = useCouponMutations();

  const rows = query.data?.items ?? [];

  const columns = [
    { key: "code", header: t("coupons.code"), render: (row) => <span className="font-medium text-ink">{row.code}</span> },
    {
      key: "coupon_type",
      header: t("coupons.type"),
      render: (row) => t(`coupons.type_name.${row.coupon_type}`),
    },
    {
      key: "value",
      header: t("coupons.value"),
      render: (row) =>
        row.coupon_type === "percent"
          ? `${row.value}%`
          : row.coupon_type === "fixed"
            ? `${row.currency} ${(row.value / 100).toFixed(2)}`
            : `${row.value} ${t("coupons.days")}`,
    },
    {
      key: "duration_cycles",
      header: t("coupons.duration"),
      render: (row) => (row.duration_cycles === 0 ? t("coupons.every_payment") : row.duration_cycles),
    },
    { key: "redemptions", header: t("coupons.used"), render: (row) => `${row.redemptions}${row.max_redemptions ? ` / ${row.max_redemptions}` : ""}` },
    { key: "campaign_name", header: t("coupons.campaign"), render: (row) => row.campaign_name || "—" },
    {
      key: "status",
      header: t("coupons.status"),
      render: (row) => (
        <Badge
          variant={
            row.status === "active" ? "success" : row.status === "expired" ? "danger" : "warning"
          }
        >
          {t(`coupons.status_name.${row.status}`)}
        </Badge>
      ),
    },
    { key: "valid_to", header: t("coupons.valid_to"), render: (row) => day(row.valid_to) },
    {
      key: "actions",
      header: "",
      className: "text-end",
      render: (row) => (
        <div className="flex justify-end gap-1">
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
          <Button
            size="sm"
            variant="ghost"
            disabled={!canEdit || row.is_active === false}
            onClick={() => deactivate.mutate(row.id)}
          >
            {t("coupons.deactivate")}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title={t("coupons.title")}
        subtitle={t("coupons.subtitle")}
        actions={
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" disabled={!canEdit} onClick={() => setBulkOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t("coupons.bulk")}
            </Button>
            <Button
              size="sm"
              disabled={!canEdit}
              onClick={() => {
                setEditing(null);
                setEditorOpen(true);
              }}
            >
              <Ticket className="h-4 w-4" aria-hidden="true" />
              {t("coupons.new")}
            </Button>
          </div>
        }
      />

      <div className="mt-5 flex flex-wrap items-end gap-3">
        <div className="w-64">
          <Input
            value={filters.search ?? ""}
            placeholder={t("coupons.search")}
            onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
          />
        </div>
        <div className="w-40">
          <Select
            value={filters.type ?? ""}
            onValueChange={(value) => setFilters((current) => ({ ...current, type: value }))}
            options={[
              { value: "", label: t("coupons.any_type") },
              ...COUPON_TYPE.map((value) => ({ value, label: t(`coupons.type_name.${value}`) })),
            ]}
          />
        </div>
        <div className="w-44">
          <Select
            value={filters.campaign_id ?? ""}
            onValueChange={(value) => setFilters((current) => ({ ...current, campaign_id: value }))}
            options={[
              { value: "", label: t("coupons.any_campaign") },
              ...(campaigns.data?.items ?? []).map((row) => ({ value: row.id, label: row.name })),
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
          emptyTitle={t("coupons.empty")}
          emptyMessage={t("coupons.empty_body")}
        />
      </div>

      <CouponEditorModal
        open={editorOpen}
        onOpenChange={setEditorOpen}
        coupon={editing}
        campaigns={campaigns.data?.items ?? []}
        busy={save.isPending}
        onSave={async (payload) => {
          await save.mutateAsync(payload);
          setEditorOpen(false);
          toast({ title: t("coupons.saved") });
        }}
      />

      <Modal
        open={bulkOpen}
        onOpenChange={setBulkOpen}
        title={t("coupons.bulk")}
        description={t("coupons.bulk_body")}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setBulkOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              loading={bulkMutation.isPending}
              disabled={!bulk.prefix}
              onClick={async () => {
                const result = await bulkMutation.mutateAsync({
                  prefix: bulk.prefix.toUpperCase(),
                  count: Number(bulk.count),
                  template: { coupon_type: bulk.coupon_type, value: Number(bulk.value) },
                });
                setCreated(result.created ?? []);
              }}
            >
              {t("coupons.generate")}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <label className="block text-sm">
            <span className="text-ink-muted">{t("coupons.prefix")}</span>
            <Input
              className="mt-1"
              value={bulk.prefix}
              maxLength={10}
              onChange={(event) => setBulk((current) => ({ ...current, prefix: event.target.value }))}
            />
          </label>
          <label className="block text-sm">
            <span className="text-ink-muted">{t("coupons.count")}</span>
            <Input
              className="mt-1"
              type="number"
              min={1}
              max={500}
              value={bulk.count}
              onChange={(event) => setBulk((current) => ({ ...current, count: event.target.value }))}
            />
          </label>
          <label className="block text-sm">
            <span className="text-ink-muted">{t("coupons.value")}</span>
            <Input
              className="mt-1"
              type="number"
              value={bulk.value}
              onChange={(event) => setBulk((current) => ({ ...current, value: event.target.value }))}
            />
          </label>
          {created.length ? (
            <div className="rounded-field border border-line bg-surface p-2 text-[12px] text-ink-muted">
              <p className="mb-1 font-medium text-ink">{t("coupons.created", { count: created.length })}</p>
              <p className="flex flex-wrap gap-1.5">
                {created.map((code) => (
                  <span key={code} className="inline-flex items-center gap-1 rounded bg-white/5 px-1.5 py-0.5">
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    {code}
                  </span>
                ))}
              </p>
            </div>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}

export default CouponsAdminPage;