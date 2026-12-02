import { useState } from "react";
import { ThumbsUp } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/DsButton";
import { Badge } from "@/components/ui/DsBadge";
import { DataTable } from "@/components/ui/DataTable";
import { FilterField } from "@/components/admin/FilterField";
import { Input, Select } from "@/components/ui/DsFields";
import { useToast } from "@/components/ui/use-toast";
import { RequestEditDrawer } from "@/components/admin/requests/RequestEditDrawer";
import { useAdminContentRequests, useContentRequestUpdate } from "@/hooks/useContentRequests";
import { t } from "@/i18n";

const STATUSES = ["new", "under_review", "planned", "added", "declined"];
const VARIANT = { new: "warning", under_review: "info", planned: "info", added: "success", declined: "danger" };

/** /admin/content/requests — the title-request queue, most votes first. */
export function ContentRequestsPage() {
  const { toast } = useToast();
  const [filters, setFilters] = useState({ status: "", search: "" });
  const [editing, setEditing] = useState({ open: false, value: null });
  const query = useAdminContentRequests(filters);
  const update = useContentRequestUpdate();
  const rows = query.data?.items ?? [];

  const save = async (payload) => {
    await update.mutateAsync(payload);
    toast({ title: t("adminRequests.saved") });
  };

  return (
    <div className="space-y-5">
      <PageHeader title={t("adminRequests.title")} subtitle={t("adminRequests.subtitle")} />

      <div className="grid gap-3 rounded-card border border-line bg-surface p-4 sm:grid-cols-2">
        <FilterField label={t("adminRequests.status_label")}>
          <Select
            value={filters.status}
            onValueChange={(next) => setFilters((current) => ({ ...current, status: next }))}
            options={[
              { value: "", label: t("common.all") },
              ...STATUSES.map((status) => ({ value: status, label: t(`adminRequests.status.${status}`) })),
            ]}
          />
        </FilterField>
        <FilterField label={t("common.search")}>
          <Input
            value={filters.search}
            placeholder={t("adminRequests.search_hint")}
            onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
          />
        </FilterField>
      </div>

      <DataTable
        loading={query.isPending}
        error={query.isError ? query.error?.message : null}
        onRetry={query.refetch}
        rows={rows}
        emptyTitle={t("adminRequests.empty")}
        columns={[
          { key: "requested_title", header: t("adminRequests.title_col"), render: (row) => row.requested_title || row.title },
          {
            key: "content_type",
            header: t("adminRequests.type"),
            render: (row) => {
              const type = row.content_type || row.requested_type || "movie";
              return <span className="text-ink-muted">{t(`adminRequests.type_${type}`) || type}</span>;
            },
          },
          { key: "year", header: t("common.year"), render: (row) => row.year || "—" },
          {
            key: "vote_count",
            header: t("adminRequests.votes"),
            render: (row) => (
              <span className="inline-flex items-center gap-1 text-ink">
                <ThumbsUp className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                {row.vote_count}
              </span>
            ),
          },
          {
            key: "status",
            header: t("adminRequests.status_label"),
            render: (row) => (
              <Badge variant={VARIANT[row.status] ?? "neutral"}>{t(`adminRequests.status.${row.status}`)}</Badge>
            ),
          },
          {
            key: "linked_title_name",
            header: t("adminRequests.linked"),
            render: (row) =>
              row.linked_title_name ? (
                <span className="text-ink-muted">
                  {row.linked_title_name}
                  {row.linked_title_published ? null : ` · ${t("adminHelp.status.draft")}`}
                </span>
              ) : (
                "—"
              ),
          },
          {
            key: "admin_note",
            header: t("adminRequests.note"),
            render: (row) => <span className="text-ink-muted">{row.admin_note || "—"}</span>,
          },
          {
            key: "actions",
            header: "",
            render: (row) => (
              <Button size="sm" variant="secondary" onClick={() => setEditing({ open: true, value: row })}>
                {t("common.edit")}
              </Button>
            ),
          },
        ]}
      />

      {editing.open ? (
        <RequestEditDrawer
          open={editing.open}
          value={editing.value}
          requests={rows}
          busy={update.isPending}
          onOpenChange={(open) => setEditing((current) => ({ ...current, open }))}
          onSave={save}
          onMerge={async (mergeIntoId) => {
            await update.mutateAsync({ id: editing.value.id, merge_into_id: mergeIntoId });
            toast({ title: t("adminRequests.merged") });
          }}
        />
      ) : null}
    </div>
  );
}

export default ContentRequestsPage;