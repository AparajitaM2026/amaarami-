import { useEffect, useState } from "react";
import { Drawer } from "@/components/ui/DsDrawer";
import { Button } from "@/components/ui/DsButton";
import { Input, Textarea } from "@/components/ui/DsFields";
import { Badge } from "@/components/ui/DsBadge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ArtworkPanel } from "@/components/catalogue/artwork/ArtworkPanel";
import { useAccess } from "@/hooks/useAccess";
import { usePerson } from "@/hooks/usePeople";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { catalogueService } from "@/services/catalogueService";
import { PEOPLE_KEY } from "@/hooks/usePeople";
import { t } from "@/i18n";

/**
 * One person's record: name, bio, photo URL and the titles they are credited
 * on. `person` is null when a new person is being created.
 */
export function PersonDrawer({ open, onOpenChange, person }) {
  const access = useAccess();
  const canEdit = access.can("people", person ? "edit" : "create");
  const canDelete = access.can("people", "delete");
  const detail = usePerson(person?.id);
  const [form, setForm] = useState({ name: "", bio: "", photo_url: "" });
  const [confirmDelete, setConfirmDelete] = useState(false);

  const save = useServiceMutation(catalogueService.upsertPerson, {
    successMessageKey: "catalogue.person.saved",
    invalidateKeys: [PEOPLE_KEY],
  });
  const remove = useServiceMutation(catalogueService.deletePerson, {
    successMessageKey: "catalogue.person.deleted",
    invalidateKeys: [PEOPLE_KEY],
  });

  useEffect(() => {
    if (!open) return;
    setForm({
      name: person?.name ?? "",
      bio: person?.bio ?? "",
      photo_url: person?.photo_url ?? "",
    });
  }, [open, person]);

  const credits = detail.data?.credits ?? [];

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={t(person ? "catalogue.person.edit_title" : "catalogue.person.new_title")}
      description={person ? t("catalogue.person.edit_subtitle") : t("catalogue.person.new_subtitle")}
      className="w-full sm:max-w-lg"
      footer={
        <>
          {person && canDelete ? (
            <Button variant="danger" size="sm" onClick={() => setConfirmDelete(true)}>
              {t("common.remove")}
            </Button>
          ) : null}
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button
            disabled={!canEdit}
            loading={save.isPending}
            onClick={() => save.mutate({ id: person?.id, ...form })}
          >
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.person.name")}</span>
          <Input
            value={form.name}
            disabled={!canEdit}
            onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.person.photo_url")}</span>
          <Input
            value={form.photo_url}
            disabled={!canEdit}
            onChange={(event) => setForm((current) => ({ ...current, photo_url: event.target.value }))}
            placeholder="https://"
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.person.bio")}</span>
          <Textarea
            value={form.bio}
            rows={5}
            disabled={!canEdit}
            onChange={(event) => setForm((current) => ({ ...current, bio: event.target.value }))}
          />
        </label>

        {person ? (
          <div className="space-y-2">
            <h3 className="font-display text-sm font-semibold text-ink">
              {t("catalogue.artwork.title")}
            </h3>
            <ArtworkPanel ownerType="person" ownerId={person.id} canEdit={canEdit} />
          </div>
        ) : null}

        {person ? (
          <div className="space-y-2">
            <h3 className="font-display text-sm font-semibold text-ink">
              {t("catalogue.person.credits")}
            </h3>
            {credits.length ? (
              <ul className="divide-y divide-line rounded-field border border-line">
                {credits.map((credit) => (
                  <li key={credit.id} className="flex items-center justify-between gap-3 px-3 py-2">
                    <span className="min-w-0 truncate text-sm text-ink">{credit.title_name || "—"}</span>
                    <Badge variant="neutral">{t(`catalogue.credit_role.${credit.credit_role}`)}</Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13px] text-ink-subtle">{t("catalogue.person.no_credits")}</p>
            )}
          </div>
        ) : null}
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={t("catalogue.person.delete_title")}
        description={t("catalogue.person.delete_body", { name: person?.name ?? "" })}
        confirmLabel={t("common.remove")}
        onConfirm={async () => {
          await remove.mutateAsync(person.id);
          onOpenChange(false);
        }}
      />
    </Drawer>
  );
}

export default PersonDrawer;