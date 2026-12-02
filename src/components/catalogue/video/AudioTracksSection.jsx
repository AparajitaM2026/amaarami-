import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button, IconButton } from "@/components/ui/DsButton";
import { Badge } from "@/components/ui/DsBadge";
import { Modal } from "@/components/ui/DsModal";
import { Checkbox, Input, Select } from "@/components/ui/DsFields";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { videoService } from "@/services/videoService";
import { t } from "@/i18n";

const INVALIDATE = [["catalogue", "video-assets"]];
const KINDS = [
  { value: "main", label: t("catalogue.video.audio_kind_main") },
  { value: "dub", label: t("catalogue.video.audio_kind_dub") },
  { value: "description", label: t("catalogue.video.audio_kind_description") },
];

/** The audio tracks of one asset. Metadata only in this build. */
export function AudioTracksSection({ asset, canEdit }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ language_code: "en", kind: "main", label: "", is_default: false });

  const save = useServiceMutation(videoService.upsertAudio, {
    successMessageKey: "catalogue.video.audio_uploaded",
    invalidateKeys: INVALIDATE,
  });
  const remove = useServiceMutation(videoService.deleteAudio, {
    successMessageKey: "catalogue.video.audio_deleted",
    invalidateKeys: INVALIDATE,
  });

  const tracks = asset.audio_tracks ?? [];
  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = async () => {
    await save.mutateAsync({
      video_asset_id: asset.id,
      language_code: form.language_code.trim(),
      kind: form.kind,
      label: form.label.trim(),
      is_default: form.is_default,
    });
    setOpen(false);
    setForm({ language_code: "en", kind: "main", label: "", is_default: false });
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h4 className="font-display text-[13px] font-semibold text-ink">
          {t("catalogue.video.audio_section")}
        </h4>
        <Button size="sm" variant="ghost" disabled={!canEdit} onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t("catalogue.video.audio_add")}
        </Button>
      </div>

      {tracks.length === 0 ? (
        <p className="text-[12px] text-ink-subtle">{t("catalogue.video.audio_none")}</p>
      ) : (
        <ul className="divide-y divide-line">
          {tracks.map((track) => (
            <li key={track.id} className="flex items-center gap-2 py-1.5 text-[12px]">
              <span className="font-mono uppercase text-ink">{track.language_code}</span>
              <Badge variant="neutral">{t(`catalogue.video.audio_kind_${track.kind}`)}</Badge>
              {track.is_default ? <Badge variant="success">{t("catalogue.video.audio_default")}</Badge> : null}
              <span className="min-w-0 flex-1 truncate text-ink-subtle">{track.label}</span>
              <IconButton
                label={t("common.remove")}
                size="sm"
                disabled={!canEdit}
                onClick={() => remove.mutate(track.id)}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-1 text-[12px] text-ink-subtle">{t("catalogue.video.audio_help")}</p>

      <Modal
        open={open}
        onOpenChange={setOpen}
        title={t("catalogue.video.audio_add")}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button loading={save.isPending} disabled={!form.language_code.trim()} onClick={submit}>
              {t("common.save")}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <label className="block space-y-1.5">
            <span className="text-[13px] text-ink-muted">{t("catalogue.video.audio_language")}</span>
            <Input value={form.language_code} maxLength={8} onChange={set("language_code")} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-[13px] text-ink-muted">{t("catalogue.video.audio_kind")}</span>
            <Select
              value={form.kind}
              onValueChange={(value) => setForm((current) => ({ ...current, kind: value }))}
              options={KINDS}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-[13px] text-ink-muted">{t("catalogue.video.audio_label")}</span>
            <Input value={form.label} maxLength={40} onChange={set("label")} />
          </label>
          <Checkbox
            label={t("catalogue.video.audio_default")}
            checked={form.is_default}
            onCheckedChange={(value) =>
              setForm((current) => ({ ...current, is_default: Boolean(value) }))
            }
          />
        </div>
      </Modal>
    </div>
  );
}

export default AudioTracksSection;