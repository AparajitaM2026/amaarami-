import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/DsModal";
import { Button } from "@/components/ui/DsButton";
import { Input, Textarea } from "@/components/ui/DsFields";
import { EpisodeVideoSection } from "@/components/catalogue/video/EpisodeVideoSection";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { catalogueService } from "@/services/catalogueService";
import { toLocalInputValue } from "@/domain/dates";
import { t } from "@/i18n";

/** Create or edit one episode of a season. */
export function EpisodeModal({ open, onOpenChange, seasonId, episode, nextNumber, titleId, canEdit = true }) {
  const [form, setForm] = useState({});
  const save = useServiceMutation(catalogueService.upsertEpisode, {
    successMessageKey: "catalogue.episode.saved",
    invalidateKeys: [["catalogue", "title", titleId], ["catalogue", "episodes", seasonId]],
  });

  useEffect(() => {
    if (!open) return;
    setForm({
      episode_number: String(episode?.episode_number ?? nextNumber ?? 1),
      name: episode?.name ?? "",
      synopsis: episode?.synopsis ?? "",
      runtime_min: episode?.runtime_min ?? "",
      release_at: toLocalInputValue(episode?.release_at),
    });
  }, [open, episode, nextNumber]);

  const set = (key) => (event) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = async () => {
    await save.mutateAsync({
      id: episode?.id,
      season_id: seasonId,
      episode_number: Number(form.episode_number) || 1,
      name: form.name,
      synopsis: form.synopsis,
      runtime_min: form.runtime_min ? Number(form.runtime_min) : undefined,
      release_at: form.release_at ? new Date(form.release_at).toISOString() : "",
    });
    onOpenChange(false);
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t(episode ? "catalogue.episode.edit_title" : "catalogue.episode.new_title")}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button onClick={submit} loading={save.isPending} disabled={!form.name?.trim()}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-4">
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.episode.number")}</span>
          <Input value={form.episode_number ?? ""} onChange={set("episode_number")} inputMode="numeric" />
        </label>
        <label className="block space-y-1.5 sm:col-span-3">
          <span className="text-[13px] text-ink-muted">{t("catalogue.episode.name")}</span>
          <Input value={form.name ?? ""} onChange={set("name")} />
        </label>
        <label className="block space-y-1.5 sm:col-span-4">
          <span className="text-[13px] text-ink-muted">{t("catalogue.episode.synopsis")}</span>
          <Textarea rows={3} value={form.synopsis ?? ""} onChange={set("synopsis")} />
        </label>
        <label className="block space-y-1.5 sm:col-span-2">
          <span className="text-[13px] text-ink-muted">{t("catalogue.episode.runtime")}</span>
          <Input value={form.runtime_min ?? ""} onChange={set("runtime_min")} inputMode="numeric" />
        </label>
        <label className="block space-y-1.5 sm:col-span-2">
          <span className="text-[13px] text-ink-muted">{t("catalogue.episode.release_at")}</span>
          <Input type="datetime-local" value={form.release_at ?? ""} onChange={set("release_at")} />
        </label>
      </div>
      {episode ? <EpisodeVideoSection episodeId={episode.id} canEdit={canEdit} /> : null}
      </div>
    </Modal>
  );
}

export default EpisodeModal;