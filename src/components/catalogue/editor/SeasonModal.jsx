import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/DsModal";
import { Button } from "@/components/ui/DsButton";
import { Input, Textarea } from "@/components/ui/DsFields";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { catalogueService } from "@/services/catalogueService";
import { t } from "@/i18n";

/** Create or edit one season of a series. */
export function SeasonModal({ open, onOpenChange, titleId, season, nextNumber }) {
  const [form, setForm] = useState({ season_number: "", name: "", synopsis: "", release_year: "" });
  const save = useServiceMutation(catalogueService.upsertSeason, {
    successMessageKey: "catalogue.season.saved",
    invalidateKeys: [["catalogue", "title", titleId]],
  });

  useEffect(() => {
    if (!open) return;
    setForm({
      season_number: String(season?.season_number ?? nextNumber ?? 1),
      name: season?.name ?? "",
      synopsis: season?.synopsis ?? "",
      release_year: season?.release_year ?? "",
    });
  }, [open, season, nextNumber]);

  const set = (key) => (event) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = async () => {
    await save.mutateAsync({
      id: season?.id,
      title_id: titleId,
      season_number: Number(form.season_number) || 1,
      name: form.name,
      synopsis: form.synopsis,
      release_year: form.release_year ? Number(form.release_year) : undefined,
    });
    onOpenChange(false);
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t(season ? "catalogue.season.edit_title" : "catalogue.season.new_title")}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button onClick={submit} loading={save.isPending}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.season.number")}</span>
          <Input value={form.season_number} onChange={set("season_number")} inputMode="numeric" />
        </label>
        <label className="block space-y-1.5 sm:col-span-2">
          <span className="text-[13px] text-ink-muted">{t("catalogue.season.name")}</span>
          <Input value={form.name} onChange={set("name")} />
        </label>
        <label className="block space-y-1.5 sm:col-span-3">
          <span className="text-[13px] text-ink-muted">{t("catalogue.season.synopsis")}</span>
          <Textarea rows={4} value={form.synopsis} onChange={set("synopsis")} />
        </label>
      </div>
    </Modal>
  );
}

export default SeasonModal;