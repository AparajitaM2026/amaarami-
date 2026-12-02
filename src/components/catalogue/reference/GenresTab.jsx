import { useState } from "react";
import { GripVertical } from "lucide-react";
import { DragDropContext, Draggable, Droppable } from "@hello-pangea/dnd";
import { Button, IconButton } from "@/components/ui/DsButton";
import { Switch } from "@/components/ui/DsFields";
import { Badge } from "@/components/ui/DsBadge";
import { QueryState } from "@/components/ui/QueryState";
import { GenreModal } from "@/components/catalogue/reference/GenreModal";
import { GENRES_KEY, useGenres } from "@/hooks/useCatalogueReference";
import { useAccess } from "@/hooks/useAccess";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { catalogueService } from "@/services/catalogueService";
import { t } from "@/i18n";

/** Genres: drag to order, toggle active, edit. */
export function GenresTab() {
  const query = useGenres();
  const access = useAccess();
  const canEdit = access.can("genres_tags", "edit");
  const [editing, setEditing] = useState(null);
  const [open, setOpen] = useState(false);

  const reorder = useServiceMutation(catalogueService.reorderGenres, {
    successMessageKey: "catalogue.genre.order_saved",
    invalidateKeys: [GENRES_KEY],
  });
  const save = useServiceMutation(catalogueService.upsertGenre, {
    successMessageKey: "catalogue.genre.saved",
    invalidateKeys: [GENRES_KEY],
  });

  const rows = query.data?.items ?? [];

  const onDragEnd = (result) => {
    if (!result.destination || result.destination.index === result.source.index) return;
    const next = [...rows];
    const [moved] = next.splice(result.source.index, 1);
    next.splice(result.destination.index, 0, moved);
    reorder.mutate(next.map((row) => row.id));
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button
          size="sm"
          disabled={!canEdit}
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
        >
          {t("catalogue.reference.new_genre")}
        </Button>
      </div>

      <QueryState
        query={query}
        isEmpty={(rows) => rows.length === 0}
        empty={{ title: t("catalogue.genre.empty_title"), message: t("catalogue.genre.empty_message") }}
      >
        {() => (
          <DragDropContext onDragEnd={onDragEnd}>
            <Droppable droppableId="genres">
              {(provided) => (
                <ul ref={provided.innerRef} {...provided.droppableProps} className="space-y-2">
                  {rows.map((genre, index) => (
                    <Draggable
                      key={genre.id}
                      draggableId={genre.id}
                      index={index}
                      isDragDisabled={!canEdit}
                    >
                      {(drag) => (
                        <li
                          ref={drag.innerRef}
                          {...drag.draggableProps}
                          className="flex items-center gap-3 rounded-field border border-line bg-surface px-3 py-2.5"
                        >
                          <span {...drag.dragHandleProps} className="text-ink-subtle" aria-hidden="true">
                            <GripVertical className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1 truncate text-sm text-ink">{genre.name}</span>
                          <span className="hidden font-mono text-[12px] text-ink-subtle sm:inline">
                            {genre.slug}
                          </span>
                          {genre.is_active === false ? (
                            <Badge variant="neutral">{t("catalogue.common.inactive")}</Badge>
                          ) : null}
                          {canEdit ? (
                            <Switch
                              checked={genre.is_active !== false}
                              onCheckedChange={(checked) =>
                                save.mutate({ id: genre.id, name: genre.name, is_active: checked })
                              }
                              aria-label={t("catalogue.common.active")}
                            />
                          ) : null}
                          <IconButton
                            label={t("common.edit")}
                            size="sm"
                            disabled={!canEdit}
                            onClick={() => {
                              setEditing(genre);
                              setOpen(true);
                            }}
                          >
                            <span className="text-[12px]">{t("common.edit")}</span>
                          </IconButton>
                        </li>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                </ul>
              )}
            </Droppable>
          </DragDropContext>
        )}
      </QueryState>

      <GenreModal open={open} onOpenChange={setOpen} genre={editing} />
    </div>
  );
}

export default GenresTab;