import { useState } from "react";
import { FolderOpen, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button, IconButton } from "@/components/ui/DsButton";
import { Input, Select } from "@/components/ui/DsFields";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { ContentStatusPill } from "@/components/catalogue/ContentStatusPill";
import { CollectionEditorModal } from "@/components/catalogue/collections/CollectionEditorModal";
import { useCollections } from "@/hooks/useCollections";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { useAccess } from "@/hooks/useAccess";
import { collectionService } from "@/services/collectionService";
import { t } from "@/i18n";

const TYPES = [
  { value: "", label: t("catalogue.collections.all_types") },
  { value: "collection", label: t("catalogue.collections.type_collection") },
  { value: "franchise", label: t("catalogue.collections.type_franchise") },
];

/** /admin/content/collections */
export function CollectionsPage() {
  const access = useAccess();
  const canEdit = access.can("collections", "edit");
  const canCreate = access.can("collections", "create");
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const query = useCollections({ search: search.trim(), collection_type: type });

  const remove = useServiceMutation(collectionService.remove, {
    successMessageKey: "catalogue.collections.deleted",
    invalidateKeys: [["catalogue", "collections"]],
  });

  const rows = query.data?.items ?? [];

  return (
    <div>
      <PageHeader
        title={t("admin.nav.collections")}
        subtitle={t("catalogue.collections.subtitle")}
        actions={
          <Button size="sm" disabled={!canCreate} onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t("catalogue.collections.new")}
          </Button>
        }
      />

      <div className="mt-6 flex flex-wrap gap-2">
        <label className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
          <Input
            value={search}
            placeholder={t("catalogue.collections.search")}
            className="ps-9"
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <label className="block w-full space-y-1 sm:w-48">
          <span className="text-[12px] text-ink-subtle">{t("catalogue.filters.filter_status")}</span>
          <Select value={type} onValueChange={setType} options={TYPES} />
        </label>
      </div>

      <div className="mt-4">
        {query.isPending ? (
          <Skeleton className="h-56 w-full" />
        ) : query.isError ? (
          <ErrorState message={query.error?.message} onRetry={() => query.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={FolderOpen}
            title={t("catalogue.collections.empty_title")}
            message={t("catalogue.collections.empty_message")}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-[13px]">
              <thead>
                <tr className="border-b border-line text-[12px] uppercase tracking-[0.06em] text-ink-subtle">
                  <th className="py-2 text-start font-medium">{t("catalogue.collections.name")}</th>
                  <th className="py-2 text-start font-medium">{t("catalogue.collections.type")}</th>
                  <th className="py-2 text-start font-medium">{t("catalogue.collections.items")}</th>
                  <th className="py-2 text-start font-medium">{t("catalogue.collections.status")}</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2.5 pe-3 text-ink">
                      {row.name}
                      <span className="block font-mono text-[12px] text-ink-subtle">/{row.slug}</span>
                    </td>
                    <td className="py-2.5 pe-3 text-ink-muted">
                      {t(`catalogue.collections.type_${row.collection_type}`)}
                    </td>
                    <td className="py-2.5 pe-3 text-ink-muted">
                      {t("catalogue.collections.item_count", { count: row.item_count ?? 0 })}
                    </td>
                    <td className="py-2.5 pe-3">
                      <ContentStatusPill status={row.status} />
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
      </div>

      <CollectionEditorModal
        open={creating || Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) {
            setCreating(false);
            setEditing(null);
          }
        }}
        collection={editing}
        canEdit={canEdit || canCreate}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={t("catalogue.collections.delete_title")}
        description={t("catalogue.collections.delete_body")}
        confirmLabel={t("common.remove")}
        onConfirm={async () => {
          await remove.mutateAsync(pendingDelete.id);
          setPendingDelete(null);
        }}
      />
    </div>
  );
}

export default CollectionsPage;