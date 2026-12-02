import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DragDropContext, Draggable, Droppable } from "@hello-pangea/dnd";
import { Plus } from "lucide-react";
import { RowCard } from "@/components/admin/homepage/RowCard";
import { RowEditorDrawer } from "@/components/admin/homepage/RowEditorDrawer";
import { HomePreviewPanel } from "@/components/admin/homepage/HomePreviewPanel";
import { Button } from "@/components/ui/DsButton";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { useAccess } from "@/hooks/useAccess";
import { useAdminMarkets } from "@/hooks/useAdminMarkets";
import { useCollections } from "@/hooks/useCollections";
import { HOMEPAGE_ROWS_KEY, useHomepageRows } from "@/hooks/useHomepageAdmin";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { catalogueService } from "@/services/catalogueService";
import { homepageAdminService } from "@/services/homepageAdminService";
import { t } from "@/i18n";

/** The sortable home row list, its editor and the live preview. */
export function HomepageRowsPage() {
  const query = useHomepageRows();
  const genresQuery = useQuery({
    queryKey: ["catalogue", "genres"],
    queryFn: () => catalogueService.listGenres(),
  });
  const collectionsQuery = useCollections();
  const marketsQuery = useAdminMarkets();
  const access = useAccess();

  const canEdit = access.can("homepage_rows", "edit");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);

  const reorder = useServiceMutation(homepageAdminService.reorderRows, {
    invalidateKeys: [HOMEPAGE_ROWS_KEY],
  });
  const save = useServiceMutation(homepageAdminService.upsertRow, {
    successMessageKey: "homepage.row_saved",
    invalidateKeys: [HOMEPAGE_ROWS_KEY],
  });
  const remove = useServiceMutation(homepageAdminService.deleteRow, {
    successMessageKey: "homepage.row_deleted",
    invalidateKeys: [HOMEPAGE_ROWS_KEY],
  });

  const rows = query.data?.items ?? [];
  const markets = (marketsQuery.data?.items ?? []).map((row) => row.code);

  const onDragEnd = (result) => {
    if (!result.destination || result.destination.index === result.source.index) return;
    const next = [...rows];
    const [moved] = next.splice(result.source.index, 1);
    next.splice(result.destination.index, 0, moved);
    reorder.mutate(next.map((row) => row.id));
  };

  const toggleActive = (row, checked) => {
    save.mutate({
      id: row.id,
      name: row.name,
      row_type: row.row_type,
      source_ref_id: row.source_ref_id ?? "",
      sort_order: row.sort_order,
      target_markets: row.target_markets ?? [],
      is_kids_row: Boolean(row.is_kids_row),
      max_items: row.max_items ?? 20,
      active_from: row.active_from ?? null,
      active_to: row.active_to ?? null,
      is_active: checked,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("homepage.title")}
        subtitle={t("homepage.subtitle")}
        actions={
          canEdit ? (
            <Button
              onClick={() => {
                setEditing(null);
                setEditorOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t("homepage.new_row")}
            </Button>
          ) : null
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-3">
          {query.isPending ? <Skeleton className="h-16 w-full" /> : null}
          {query.isError ? (
            <ErrorState message={query.error?.message} onRetry={query.refetch} />
          ) : null}
          {query.data && !rows.length ? <EmptyState title={t("homepage.rows_empty")} /> : null}

          <DragDropContext onDragEnd={onDragEnd}>
            <Droppable droppableId="homepage-rows">
              {(provided) => (
                <div ref={provided.innerRef} {...provided.droppableProps} className="space-y-2">
                  {rows.map((row, index) => (
                    <Draggable key={row.id} draggableId={row.id} index={index} isDragDisabled={!canEdit}>
                      {(drag) => (
                        <RowCard
                          row={row}
                          innerRef={drag.innerRef}
                          draggableProps={drag.draggableProps}
                          dragHandleProps={drag.dragHandleProps}
                          isDragging={drag.isDragging}
                          canEdit={canEdit}
                          onEdit={(current) => {
                            setEditing(current);
                            setEditorOpen(true);
                          }}
                          onDelete={setPendingDelete}
                          onToggleActive={toggleActive}
                        />
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
          </DragDropContext>
        </div>

        <HomePreviewPanel />
      </div>

      <RowEditorDrawer
        open={editorOpen}
        onOpenChange={setEditorOpen}
        row={editing}
        genres={genresQuery.data?.items ?? []}
        collections={collectionsQuery.data?.items ?? []}
        markets={markets}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={t("homepage.delete_title")}
        description={t("homepage.delete_body")}
        confirmLabel={t("common.remove")}
        onConfirm={async () => {
          await remove.mutateAsync(pendingDelete.id);
          setPendingDelete(null);
        }}
      />
    </div>
  );
}

export default HomepageRowsPage;