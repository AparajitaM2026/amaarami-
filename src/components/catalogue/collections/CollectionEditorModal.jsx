import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/DsModal";
import { Button } from "@/components/ui/DsButton";
import { Input, Select, Textarea } from "@/components/ui/DsFields";
import { ContentStatusPill } from "@/components/catalogue/ContentStatusPill";
import { ArtworkPanel } from "@/components/catalogue/artwork/ArtworkPanel";
import { CollectionItemsEditor } from "@/components/catalogue/collections/CollectionItemsEditor";
import { useCollection } from "@/hooks/useCollections";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { collectionService } from "@/services/collectionService";
import { t } from "@/i18n";

const TYPES = [
  { value: "collection", label: t("catalogue.collections.type_collection") },
  { value: "franchise", label: t("catalogue.collections.type_franchise") },
];

/**
 * Create a collection, then edit its artwork and its ordered titles in the
 * same dialog once it exists.
 */
export function CollectionEditorModal({ open, onOpenChange, collection, canEdit }) {
  const [current, setCurrent] = useState(collection ?? null);
  const [form, setForm] = useState({ name: "", slug: "", collection_type: "collection", description: "" });
  const detail = useCollection(current?.id);

  const save = useServiceMutation(collectionService.upsert, {
    successMessageKey: "catalogue.collections.saved",
    invalidateKeys: [["catalogue", "collections"], ["catalogue", "collection"]],
  });

  useEffect(() => {
    if (!open) return;
    setCurrent(collection ?? null);
    setForm({
      name: collection?.name ?? "",
      slug: collection?.slug ?? "",
      collection_type: collection?.collection_type ?? "collection",
      description: collection?.description ?? "",
    });
  }, [open, collection]);

  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const submit = async () => {
    const saved = await save.mutateAsync({ id: current?.id, ...form });
    setCurrent(saved);
    setForm({
      name: saved.name,
      slug: saved.slug,
      collection_type: saved.collection_type,
      description: saved.description ?? "",
    });
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t(current ? "catalogue.collections.edit" : "catalogue.collections.new")}
      size="xl"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("common.close")}
          </Button>
          <Button loading={save.isPending} disabled={!canEdit || !form.name.trim()} onClick={submit}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="max-h-[70vh] space-y-5 overflow-y-auto pe-1">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-[13px] text-ink-muted">{t("catalogue.collections.name")}</span>
            <Input value={form.name} maxLength={120} disabled={!canEdit} onChange={set("name")} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-[13px] text-ink-muted">{t("catalogue.collections.slug")}</span>
            <Input value={form.slug} maxLength={120} disabled={!canEdit} onChange={set("slug")} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-[13px] text-ink-muted">{t("catalogue.collections.type")}</span>
            <Select
              value={form.collection_type}
              onValueChange={(value) => setForm((prev) => ({ ...prev, collection_type: value }))}
              options={TYPES}
              disabled={!canEdit}
            />
          </label>
          {current ? (
            <div className="flex items-end gap-2 pb-2">
              <ContentStatusPill status={current.status} />
            </div>
          ) : null}
          <label className="block space-y-1.5 sm:col-span-2">
            <span className="text-[13px] text-ink-muted">{t("catalogue.collections.description")}</span>
            <Textarea
              rows={2}
              maxLength={1000}
              value={form.description}
              disabled={!canEdit}
              onChange={set("description")}
            />
          </label>
        </div>

        {current?.id ? (
          <>
            <section className="space-y-2 border-t border-line pt-4">
              <h4 className="font-display text-sm font-semibold text-ink">
                {t("catalogue.collections.items")}
              </h4>
              <CollectionItemsEditor
                collectionId={current.id}
                items={detail.data?.items ?? []}
                canEdit={canEdit}
              />
            </section>

            <section className="space-y-2 border-t border-line pt-4">
              <h4 className="font-display text-sm font-semibold text-ink">
                {t("catalogue.artwork.title")}
              </h4>
              <ArtworkPanel ownerType="collection" ownerId={current.id} canEdit={canEdit} />
            </section>
          </>
        ) : (
          <p className="text-[12px] text-ink-subtle">{t("catalogue.collections.no_items")}</p>
        )}
      </div>
    </Modal>
  );
}

export default CollectionEditorModal;