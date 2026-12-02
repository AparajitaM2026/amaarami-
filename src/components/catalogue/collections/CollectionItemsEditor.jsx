import { useEffect, useState } from "react";
import { GripVertical, Search, X } from "lucide-react";
import { DragDropContext, Draggable, Droppable } from "@hello-pangea/dnd";
import { Button, IconButton } from "@/components/ui/DsButton";
import { Input } from "@/components/ui/DsFields";
import { ContentStatusPill } from "@/components/catalogue/ContentStatusPill";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { catalogueService } from "@/services/catalogueService";
import { collectionService } from "@/services/collectionService";
import { t } from "@/i18n";

/** The ordered titles of a collection: search to add, drag to reorder. */
export function CollectionItemsEditor({ collectionId, items = [], canEdit }) {
  const [order, setOrder] = useState([]);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);

  const save = useServiceMutation(
    ({ ids }) => collectionService.setItems(collectionId, ids),
    {
      successMessageKey: "catalogue.collections.order_saved",
      invalidateKeys: [
        ["catalogue", "collection", collectionId],
        ["catalogue", "collections"],
      ],
    },
  );

  useEffect(() => {
    setOrder(items.map((row) => ({ title_id: row.title_id, name: row.name, status: row.status })));
  }, [items]);

  const persist = async (next) => {
    setOrder(next);
    if (next.length || order.length) {
      await save.mutateAsync({ ids: next.map((row) => row.title_id) });
    }
  };

  const findTitles = async (term) => {
    setSearch(term);
    if (term.trim().length < 2) {
      setResults([]);
      return;
    }
    const page = await catalogueService.listTitles({ search: term.trim(), page_size: 8 });
    setResults(page?.items ?? []);
  };

  const add = (item) => {
    if (order.some((row) => row.title_id === item.id)) return;
    persist([...order, { title_id: item.id, name: item.name || item.original_title, status: item.status }]);
    setSearch("");
    setResults([]);
  };

  const remove = (titleId) => persist(order.filter((row) => row.title_id !== titleId));

  const onDragEnd = (result) => {
    if (!result.destination || result.destination.index === result.source.index) return;
    const next = [...order];
    const [moved] = next.splice(result.source.index, 1);
    next.splice(result.destination.index, 0, moved);
    persist(next);
  };

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
        <Input
          value={search}
          disabled={!canEdit}
          placeholder={t("catalogue.collections.search_titles")}
          className="ps-9"
          onChange={(event) => findTitles(event.target.value)}
        />
        {search.trim().length >= 2 ? (
          <ul className="absolute inset-x-0 top-full z-20 mt-1 max-h-56 overflow-y-auto rounded-field border border-line bg-surface-elevated shadow-xl">
            {results.length === 0 ? (
              <li className="px-3 py-2 text-[13px] text-ink-subtle">
                {t("catalogue.collections.no_results")}
              </li>
            ) : (
              results.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="block w-full px-3 py-2 text-start text-[13px] text-ink hover:bg-white/5"
                    onClick={() => add(item)}
                  >
                    {item.name || item.original_title}
                  </button>
                </li>
              ))
            )}
          </ul>
        ) : null}
      </div>

      {order.length === 0 ? (
        <p className="text-[13px] text-ink-subtle">{t("catalogue.collections.no_items")}</p>
      ) : (
        <>
          <p className="text-[12px] text-ink-subtle">{t("catalogue.collections.reorder_hint")}</p>
          <DragDropContext onDragEnd={onDragEnd}>
            <Droppable droppableId="collection-items">
              {(provided) => (
                <ul ref={provided.innerRef} {...provided.droppableProps} className="divide-y divide-line">
                  {order.map((row, index) => (
                    <Draggable key={row.title_id} draggableId={row.title_id} index={index} isDragDisabled={!canEdit}>
                      {(handle) => (
                        <li
                          ref={handle.innerRef}
                          {...handle.draggableProps}
                          className="flex items-center gap-2 py-2 text-[13px]"
                        >
                          <span
                            {...handle.dragHandleProps}
                            className="cursor-grab text-ink-subtle"
                            aria-hidden="true"
                          >
                            <GripVertical className="h-4 w-4" />
                          </span>
                          <span className="w-6 text-end font-mono text-[12px] text-ink-subtle">
                            {index + 1}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-ink">{row.name}</span>
                          {row.status ? <ContentStatusPill status={row.status} /> : null}
                          <IconButton
                            label={t("common.remove")}
                            size="sm"
                            disabled={!canEdit}
                            onClick={() => remove(row.title_id)}
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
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
        </>
      )}
    </div>
  );
}

export default CollectionItemsEditor;