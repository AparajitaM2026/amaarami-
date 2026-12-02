import { useState } from "react";
import { Clock, Globe2, Pencil, Plus, Trash2 } from "lucide-react";
import { Button, IconButton } from "@/components/ui/DsButton";
import { Badge } from "@/components/ui/DsBadge";
import { Select } from "@/components/ui/DsFields";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { LicenceWindowModal } from "@/components/catalogue/rights/LicenceWindowModal";
import { useLicenceWindows } from "@/hooks/useRights";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { rightsService } from "@/services/rightsService";
import { formatLocal } from "@/domain/dates";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

const STATE_VARIANTS = { active: "success", upcoming: "info", expired: "neutral" };

const FILTERS = [
  { value: "", label: t("catalogue.rights.all_states") },
  { value: "active", label: t("catalogue.rights.state_active") },
  { value: "upcoming", label: t("catalogue.rights.state_upcoming") },
  { value: "expired", label: t("catalogue.rights.state_expired") },
  { value: "expiring", label: t("catalogue.rights.expiring") },
];

/** Licence windows, filtered by state; used by the Rights page and the editor. */
export function LicenceWindowsTable({ titleId, licensors, canEdit }) {
  const [status, setStatus] = useState("");
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const query = useLicenceWindows({ title_id: titleId, status });
  // The quick chip's count: windows ending in the next 30 days, whatever the filter is.
  const expiringQuery = useLicenceWindows({ title_id: titleId, status: "expiring" });
  const expiringCount = expiringQuery.data?.items?.length ?? 0;

  const remove = useServiceMutation(rightsService.deleteWindow, {
    successMessageKey: "catalogue.rights.window_deleted",
    invalidateKeys: [["catalogue", "licence-windows"], ["catalogue", "unlicensed-published"]],
  });

  if (query.isPending) return <Skeleton className="h-40 w-full" />;
  if (query.isError) {
    return <ErrorState message={query.error?.message} onRetry={() => query.refetch()} />;
  }

  const rows = query.data?.items ?? [];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-end gap-2">
          <label className="block w-full space-y-1 sm:w-56">
            <span className="text-[12px] text-ink-subtle">{t("catalogue.rights.filter_status")}</span>
            <Select value={status} onValueChange={setStatus} options={FILTERS} />
          </label>
          <button
            type="button"
            aria-pressed={status === "expiring"}
            onClick={() => setStatus((current) => (current === "expiring" ? "" : "expiring"))}
            className={cn(
              "inline-flex h-11 items-center gap-2 rounded-field border px-3.5 text-sm transition-colors duration-150",
              status === "expiring"
                ? "border-brand bg-brand/10 text-ink"
                : "border-line bg-surface text-ink-muted hover:border-white/20 hover:text-ink",
            )}
          >
            <Clock className="h-4 w-4" aria-hidden="true" />
            {t("catalogue.rights.expiring")}
            <Badge variant={expiringCount ? "warning" : "neutral"}>{expiringCount}</Badge>
          </button>
        </div>
        <Button size="sm" disabled={!canEdit} onClick={() => setCreating(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t("catalogue.rights.window_new")}
        </Button>
      </div>

      {rows.length === 0 ? (
        <p className="text-[13px] text-ink-subtle">{t("catalogue.rights.window_none")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-start text-[13px]">
            <thead>
              <tr className="border-b border-line text-[12px] uppercase tracking-[0.06em] text-ink-subtle">
                {titleId ? null : <th className="py-2 text-start font-medium">{t("catalogue.rights.window_title")}</th>}
                <th className="py-2 text-start font-medium">{t("catalogue.rights.window_licensor")}</th>
                <th className="py-2 text-start font-medium">{t("catalogue.rights.window_start")}</th>
                <th className="py-2 text-start font-medium">{t("catalogue.rights.window_end")}</th>
                <th className="py-2 text-start font-medium">{t("catalogue.rights.window_territories")}</th>
                <th className="py-2 text-start font-medium">{t("catalogue.rights.window_plans")}</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row) => (
                <tr key={row.id} className="align-top">
                  {titleId ? null : (
                    <td className="py-2.5 pe-3 text-ink">{row.title_name || row.title_id}</td>
                  )}
                  <td className="py-2.5 pe-3 text-ink-muted">{row.licensor_name || "-"}</td>
                  <td className="py-2.5 pe-3 text-ink-muted">{formatLocal(row.start_at)}</td>
                  <td className="py-2.5 pe-3 text-ink-muted">
                    {formatLocal(row.end_at)}
                    <span className="ms-2 inline-flex flex-wrap gap-1">
                      <Badge variant={STATE_VARIANTS[row.state] ?? "neutral"}>
                        {t(`catalogue.rights.state_${row.state}`)}
                      </Badge>
                      {row.state === "active" && row.days_left <= 30 ? (
                        <Badge variant="warning">
                          {t("catalogue.rights.days_left", { days: row.days_left })}
                        </Badge>
                      ) : null}
                    </span>
                  </td>
                  <td className="py-2.5 pe-3 text-ink-muted">
                    {row.territories?.length ? (
                      <span>
                        {row.territories.slice(0, 4).join(", ")}
                        {row.territories.length > 4 ? ` +${row.territories.length - 4}` : ""}
                      </span>
                    ) : (
                      <span className="flex items-center gap-1">
                        <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {t("catalogue.rights.window_worldwide")}
                      </span>
                    )}
                    {row.is_exclusive ? (
                      <Badge variant="info" className="ms-1">
                        {t("catalogue.rights.window_exclusive")}
                      </Badge>
                    ) : null}
                  </td>
                  <td className="py-2.5 pe-3 text-ink-muted">
                    {row.allowed_plan_tiers?.length ? row.allowed_plan_tiers.join(", ") : t("catalogue.rights.window_plans_all")}
                  </td>
                  <td className="py-2.5 text-end">
                    <span className="inline-flex gap-1">
                      <IconButton
                        label={t("common.edit")}
                        size="sm"
                        disabled={!canEdit}
                        onClick={() => setEditing(row)}
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </IconButton>
                      <IconButton
                        label={t("common.remove")}
                        size="sm"
                        disabled={!canEdit}
                        onClick={() => setPendingDelete(row)}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </IconButton>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <LicenceWindowModal
        open={creating || Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) {
            setCreating(false);
            setEditing(null);
          }
        }}
        window={editing}
        titleId={titleId}
        licensors={licensors}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={t("catalogue.rights.window_delete_title")}
        description={t("catalogue.rights.window_delete_body")}
        confirmLabel={t("common.remove")}
        onConfirm={async () => {
          await remove.mutateAsync(pendingDelete.id);
          setPendingDelete(null);
        }}
      />
    </div>
  );
}

export default LicenceWindowsTable;