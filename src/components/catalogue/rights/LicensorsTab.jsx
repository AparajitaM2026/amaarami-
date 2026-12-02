import { useState } from "react";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Button, IconButton } from "@/components/ui/DsButton";
import { Badge } from "@/components/ui/DsBadge";
import { Input } from "@/components/ui/DsFields";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { LicensorModal } from "@/components/catalogue/rights/LicensorModal";
import { useLicensors } from "@/hooks/useRights";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { rightsService } from "@/services/rightsService";
import { countryName } from "@/domain/countries";
import { t } from "@/i18n";

/** Licensor directory with contract terms and window counts. */
export function LicensorsTab({ canEdit }) {
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const query = useLicensors(search.trim());

  const remove = useServiceMutation(rightsService.deleteLicensor, {
    successMessageKey: "catalogue.rights.licensor_deleted",
    invalidateKeys: [["catalogue", "licensors"]],
  });

  if (query.isPending) return <Skeleton className="h-40 w-full" />;
  if (query.isError) {
    return <ErrorState message={query.error?.message} onRetry={() => query.refetch()} />;
  }

  const rows = query.data?.items ?? [];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
          <Input
            value={search}
            placeholder={t("common.search")}
            className="ps-9"
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <Button size="sm" disabled={!canEdit} onClick={() => setCreating(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t("catalogue.rights.licensor_new")}
        </Button>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={Pencil} title={t("catalogue.rights.licensor_none")} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-[13px]">
            <thead>
              <tr className="border-b border-line text-[12px] uppercase tracking-[0.06em] text-ink-subtle">
                <th className="py-2 text-start font-medium">{t("catalogue.rights.licensor_name")}</th>
                <th className="py-2 text-start font-medium">{t("catalogue.rights.licensor_contact_name")}</th>
                <th className="py-2 text-start font-medium">{t("catalogue.rights.licensor_country")}</th>
                <th className="py-2 text-start font-medium">{t("catalogue.rights.licensor_royalty_model")}</th>
                <th className="py-2 text-start font-medium">{t("catalogue.rights.window_count", { count: "" })}</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="py-2.5 pe-3 text-ink">
                    {row.name}
                    {row.status === "inactive" ? (
                      <Badge variant="neutral" className="ms-2">
                        {t("catalogue.rights.status_inactive")}
                      </Badge>
                    ) : null}
                  </td>
                  <td className="py-2.5 pe-3 text-ink-muted">
                    {row.contact_name || "-"}
                    {row.contact_email ? (
                      <span className="block text-[12px] text-ink-subtle">{row.contact_email}</span>
                    ) : null}
                  </td>
                  <td className="py-2.5 pe-3 text-ink-muted">
                    {row.country ? countryName(row.country) : "-"}
                  </td>
                  <td className="py-2.5 pe-3 text-ink-muted">
                    {t(`catalogue.rights.royalty_${row.royalty_model}`)}
                    {row.royalty_rate_bps ? (
                      <span className="ms-1 text-ink-subtle">
                        {(Number(row.royalty_rate_bps) / 100).toFixed(2)}%
                      </span>
                    ) : null}
                  </td>
                  <td className="py-2.5 pe-3 text-ink-muted">
                    {t("catalogue.rights.window_count", { count: row.window_count ?? 0 })}
                    <span className="block text-[12px] text-ink-subtle">
                      {t("catalogue.rights.active_count", { count: row.active_window_count ?? 0 })}
                    </span>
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

      <LicensorModal
        open={creating || Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) {
            setCreating(false);
            setEditing(null);
          }
        }}
        licensor={editing}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={t("catalogue.rights.licensor_delete_title")}
        description={t("catalogue.rights.licensor_delete_body", { name: pendingDelete?.name ?? "" })}
        confirmLabel={t("common.remove")}
        onConfirm={async () => {
          await remove.mutateAsync(pendingDelete.id);
          setPendingDelete(null);
        }}
      />
    </div>
  );
}

export default LicensorsTab;