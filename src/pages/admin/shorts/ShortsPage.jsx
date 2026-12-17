import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/DsButton";
import { Badge } from "@/components/ui/DsBadge";
import { Checkbox, Input, Select } from "@/components/ui/DsFields";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Image } from "@/components/ui/image";
import { useShortAction, useShortsList, useShortsOptions } from "@/hooks/useShortsAdmin";
import { statusVariant } from "@/components/admin/shorts/shortMeta";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

const COLUMNS = ["title", "linked_title", "duration", "status", "views", "likes", "published"];

export function ShortsPage() {
  const navigate = useNavigate();
  const options = useShortsOptions();
  const [filters, setFilters] = useState({ status: "", q: "" });
  const list = useShortsList(filters);
  const action = useShortAction();
  const [selected, setSelected] = useState([]);

  const items = list.data?.items ?? [];
  const canPublish = options.data?.can_publish === true;

  const toggle = (id) =>
    setSelected((current) =>
      current.includes(id) ? current.filter((row) => row !== id) : [...current, id],
    );

  const bulk = (status) =>
    action.mutate(
      { action: "bulk", payload: [selected, status] },
      { onSuccess: () => setSelected([]) },
    );

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("admin.shorts.title")}
        subtitle={t("admin.shorts.subtitle")}
        actions={
          options.data?.can_manage ? (
            <Button size="sm" onClick={() => navigate({ to: "/admin/content/shorts/new" })}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t("admin.shorts.new")}
            </Button>
          ) : null
        }
      />

      <div className="flex flex-wrap items-end gap-3 rounded-card border border-line bg-surface p-3">
        <div className="min-w-[220px] flex-1">
          <Input
            value={filters.q}
            onChange={(event) => setFilters((current) => ({ ...current, q: event.target.value }))}
            placeholder={t("admin.shorts.search_placeholder")}
            aria-label={t("admin.shorts.search_placeholder")}
          />
        </div>
        <div className="w-[170px]">
          <Select
            ariaLabel={t("admin.shorts.filter_status")}
            value={filters.status}
            onValueChange={(value) => setFilters((current) => ({ ...current, status: value }))}
            options={[
              { value: "", label: t("admin.shorts.all") },
              { value: "draft", label: t("admin.shorts.status_draft") },
              { value: "in_review", label: t("admin.shorts.status_in_review") },
              { value: "published", label: t("admin.shorts.status_published") },
              { value: "archived", label: t("admin.shorts.status_archived") },
            ]}
          />
        </div>
        {selected.length ? (
          <div className="ms-auto flex items-center gap-2">
            <span className="text-[12px] text-ink-muted">{selected.length}</span>
            {canPublish ? (
              <Button size="sm" loading={action.isPending} onClick={() => bulk("published")}>
                {t("admin.shorts.bulk_publish")}
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="secondary"
              loading={action.isPending}
              onClick={() => bulk("archived")}
            >
              {t("admin.shorts.bulk_archive")}
            </Button>
          </div>
        ) : null}
      </div>

      {list.isLoading ? (
        <Skeleton className="h-64 w-full rounded-card" />
      ) : list.isError ? (
        <ErrorState onRetry={() => list.refetch()} />
      ) : !items.length ? (
        <EmptyState title={t("admin.shorts.empty")} />
      ) : (
        <div className="overflow-x-auto rounded-card border border-line">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-surface text-[12px] uppercase tracking-wide text-ink-subtle">
              <tr>
                <th className="w-10 px-3 py-2" />
                {COLUMNS.map((column) => (
                  <th key={column} className="px-3 py-2 text-start font-medium">
                    {t(`admin.shorts.${column}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.id} className="border-t border-line hover:bg-white/5">
                  <td className="px-3 py-2">
                    <Checkbox
                      aria-label={row.title}
                      checked={selected.includes(row.id)}
                      onCheckedChange={() => toggle(row.id)}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-3">
                      <div className="h-14 w-9 shrink-0 overflow-hidden rounded-sm bg-surface-elevated">
                        <Image
                          src={row.poster_image || row.thumbnail_url}
                          alt=""
                          fittingType="fill"
                          className="h-full w-full"
                        />
                      </div>
                      <Link
                        to="/admin/content/shorts/$shortId"
                        params={{ shortId: row.id }}
                        className="font-medium text-ink hover:text-brand"
                      >
                        {row.title}
                      </Link>
                    </div>
                  </td>
                  <td className="px-3 py-2 text-ink-muted">
                    {row.linked_title_name || "—"}
                  </td>
                  <td className="px-3 py-2 keep-ltr tabular-nums text-ink-muted">
                    {row.duration_sec}s
                  </td>
                  <td className="px-3 py-2">
                    <Badge variant={statusVariant(row.status)}>
                      {t(`admin.shorts.status_${row.status}`)}
                    </Badge>
                  </td>
                  <td className="px-3 py-2 tabular-nums">{row.views}</td>
                  <td className="px-3 py-2 tabular-nums">{row.likes}</td>
                  <td className="px-3 py-2 keep-ltr text-[12px] text-ink-muted">
                    {row.publish_at ? formatLocal(row.publish_at, { dateStyle: "medium", timeStyle: null }) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default ShortsPage;