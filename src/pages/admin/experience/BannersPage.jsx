import { useState } from "react";
import { DragDropContext, Draggable, Droppable } from "@hello-pangea/dnd";
import { GripVertical, Pencil, Plus, Trash2 } from "lucide-react";
import { BannerEditorDrawer } from "@/components/admin/homepage/BannerEditorDrawer";
import { Badge } from "@/components/ui/DsBadge";
import { Button, IconButton } from "@/components/ui/DsButton";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Image } from "@/components/ui/image";
import { useAccess } from "@/hooks/useAccess";
import { useAdminMarkets } from "@/hooks/useAdminMarkets";
import { BANNERS_KEY, useBanners } from "@/hooks/useHomepageAdmin";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { homepageAdminService } from "@/services/homepageAdminService";
import { formatLocal } from "@/domain/dates";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

function windowLabel(row) {
  if (!row.active_from && !row.active_to) return t("homepage.always");
  const from = row.active_from ? formatLocal(row.active_from) : "…";
  const to = row.active_to ? formatLocal(row.active_to) : "…";
  return `${from} – ${to}`;
}

/** The hero banners, in rotation order, with their editor. */
export function BannersPage() {
  const query = useBanners();
  const marketsQuery = useAdminMarkets();
  const access = useAccess();
  const canEdit = access.can("banners", "edit");

  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);

  const reorder = useServiceMutation(homepageAdminService.reorderBanners, {
    invalidateKeys: [BANNERS_KEY],
  });
  const remove = useServiceMutation(homepageAdminService.deleteBanner, {
    successMessageKey: "homepage.banner_deleted",
    invalidateKeys: [BANNERS_KEY],
  });

  const banners = query.data?.items ?? [];
  const markets = (marketsQuery.data?.items ?? []).map((row) => row.code);

  const onDragEnd = (result) => {
    if (!result.destination || result.destination.index === result.source.index) return;
    const next = [...banners];
    const [moved] = next.splice(result.source.index, 1);
    next.splice(result.destination.index, 0, moved);
    reorder.mutate(next.map((row) => row.id));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("homepage.banners_title")}
        subtitle={t("homepage.banners_subtitle")}
        actions={
          canEdit ? (
            <Button
              onClick={() => {
                setEditing(null);
                setEditorOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t("homepage.new_banner")}
            </Button>
          ) : null
        }
      />

      {query.isPending ? <Skeleton className="h-32 w-full" /> : null}
      {query.isError ? <ErrorState message={query.error?.message} onRetry={query.refetch} /> : null}
      {query.data && !banners.length ? <EmptyState title={t("homepage.banners_empty")} /> : null}

      <DragDropContext onDragEnd={onDragEnd}>
        <Droppable droppableId="banners" direction="horizontal">
          {(provided) => (
            <div
              ref={provided.innerRef}
              {...provided.droppableProps}
              className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
            >
              {banners.map((banner, index) => (
                <Draggable key={banner.id} draggableId={banner.id} index={index} isDragDisabled={!canEdit}>
                  {(drag) => (
                    <div
                      ref={drag.innerRef}
                      {...drag.draggableProps}
                      className={cn(
                        "overflow-hidden rounded-card border border-line bg-surface",
                        drag.isDragging && "border-brand/60 shadow-lg",
                      )}
                    >
                      <div className="relative aspect-video bg-surface-elevated">
                        {banner.image_url || banner.effective_image_url ? (
                          <Image
                            src={banner.image_url || banner.effective_image_url}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : null}
                        <div className="scrim-bottom absolute inset-0" aria-hidden="true" />
                        <span
                          {...drag.dragHandleProps}
                          className="absolute end-2 top-2 flex h-8 w-6 items-center justify-center rounded bg-black/50 text-ink"
                          aria-hidden="true"
                        >
                          <GripVertical className="h-4 w-4" />
                        </span>
                        <div className="absolute inset-x-3 bottom-2">
                          <p className="clamp-2 text-[14px] font-semibold text-ink">
                            {banner.headline || banner.title_name}
                          </p>
                          <p className="text-[12px] text-ink-muted">{banner.title_name}</p>
                        </div>
                      </div>
                      <div className="flex items-start justify-between gap-2 p-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap gap-1">
                            <Badge>{banner.cta_action}</Badge>
                            {banner.is_kids_only ? (
                              <Badge variant="info">{t("homepage.kids_only")}</Badge>
                            ) : null}
                            {banner.is_active === false ? (
                              <Badge variant="warning">{t("common.off")}</Badge>
                            ) : null}
                          </div>
                          <p className="text-[12px] text-ink-subtle">
                            {banner.target_markets?.length
                              ? banner.target_markets.join(", ")
                              : t("homepage.all_markets")}
                            {" · "}
                            {windowLabel(banner)}
                          </p>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <IconButton
                            label={t("common.edit")}
                            size="sm"
                            disabled={!canEdit}
                            onClick={() => {
                              setEditing(banner);
                              setEditorOpen(true);
                            }}
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </IconButton>
                          <IconButton
                            label={t("common.remove")}
                            size="sm"
                            disabled={!canEdit}
                            onClick={() => setPendingDelete(banner)}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </IconButton>
                        </div>
                      </div>
                    </div>
                  )}
                </Draggable>
              ))}
              {provided.placeholder}
            </div>
          )}
        </Droppable>
      </DragDropContext>

      <BannerEditorDrawer
        open={editorOpen}
        onOpenChange={setEditorOpen}
        banner={editing}
        markets={markets}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={t("homepage.banner_delete_title")}
        description={t("homepage.banner_delete_body")}
        confirmLabel={t("common.remove")}
        onConfirm={async () => {
          await remove.mutateAsync(pendingDelete.id);
          setPendingDelete(null);
        }}
      />
    </div>
  );
}

export default BannersPage;