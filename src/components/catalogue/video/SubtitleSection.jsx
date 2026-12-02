import { useState } from "react";
import { Plus, Star, Trash2 } from "lucide-react";
import { Button, IconButton } from "@/components/ui/DsButton";
import { Badge } from "@/components/ui/DsBadge";
import { Modal } from "@/components/ui/DsModal";
import { Checkbox, Input, Select } from "@/components/ui/DsFields";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { videoService } from "@/services/videoService";
import { t } from "@/i18n";

const INVALIDATE = [["catalogue", "video-assets"]];
const KINDS = [
  { value: "subtitles", label: t("catalogue.video.kind_subtitles") },
  { value: "captions", label: t("catalogue.video.kind_captions") },
  { value: "sdh", label: t("catalogue.video.kind_sdh") },
];

/** The subtitle tracks of one asset, with the .vtt / .srt upload. */
export function SubtitleSection({ asset, canEdit }) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState(null);
  const [language, setLanguage] = useState("en");
  const [kind, setKind] = useState("subtitles");
  const [isDefault, setIsDefault] = useState(false);

  const upload = useServiceMutation(videoService.uploadSubtitle, {
    successMessageKey: "catalogue.video.subtitle_uploaded",
    invalidateKeys: INVALIDATE,
  });
  const remove = useServiceMutation(videoService.deleteSubtitle, {
    successMessageKey: "catalogue.video.subtitle_deleted",
    invalidateKeys: INVALIDATE,
  });
  const makeDefault = useServiceMutation(videoService.setDefaultSubtitle, {
    successMessageKey: "catalogue.video.subtitle_default_set",
    invalidateKeys: INVALIDATE,
  });

  const tracks = asset.subtitles ?? [];

  const submit = async () => {
    await upload.mutateAsync({
      video_asset_id: asset.id,
      language_code: language.trim(),
      kind,
      is_default: isDefault,
      file,
    });
    setOpen(false);
    setFile(null);
    setLanguage("en");
    setKind("subtitles");
    setIsDefault(false);
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h4 className="font-display text-[13px] font-semibold text-ink">
          {t("catalogue.video.subtitle_section")}
        </h4>
        <Button size="sm" variant="ghost" disabled={!canEdit} onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t("catalogue.video.subtitle_add")}
        </Button>
      </div>

      {tracks.length === 0 ? (
        <p className="text-[12px] text-ink-subtle">{t("catalogue.video.subtitle_none")}</p>
      ) : (
        <ul className="divide-y divide-line">
          {tracks.map((track) => (
            <li key={track.id} className="flex flex-wrap items-center gap-2 py-1.5 text-[12px]">
              <span className="font-mono uppercase text-ink">{track.language_code}</span>
              <Badge variant="neutral">{t(`catalogue.video.kind_${track.kind}`)}</Badge>
              {track.is_default ? <Badge variant="success">{t("catalogue.video.subtitle_default")}</Badge> : null}
              <span className="min-w-0 flex-1 truncate font-mono text-ink-subtle">
                {track.file_url}
              </span>
              {!track.is_default ? (
                <IconButton
                  label={t("catalogue.video.subtitle_default")}
                  size="sm"
                  disabled={!canEdit}
                  onClick={() => makeDefault.mutate(track.id)}
                >
                  <Star className="h-4 w-4" aria-hidden="true" />
                </IconButton>
              ) : null}
              <IconButton
                label={t("catalogue.video.subtitle_delete")}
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

      <Modal
        open={open}
        onOpenChange={setOpen}
        title={t("catalogue.video.subtitle_add")}
        description={t("catalogue.video.subtitle_file_help")}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button loading={upload.isPending} disabled={!file || !language.trim()} onClick={submit}>
              {t("common.save")}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <label className="block space-y-1.5">
            <span className="text-[13px] text-ink-muted">{t("catalogue.video.subtitle_file")}</span>
            <input
              type="file"
              accept=".vtt,.srt,text/vtt"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              className="block w-full cursor-pointer rounded-field border border-line bg-surface px-3 py-2.5 text-[13px] text-ink file:me-3 file:rounded-field file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-[13px] file:text-ink"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-[13px] text-ink-muted">{t("catalogue.video.subtitle_language")}</span>
            <Input value={language} maxLength={8} onChange={(event) => setLanguage(event.target.value)} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-[13px] text-ink-muted">{t("catalogue.video.subtitle_kind")}</span>
            <Select value={kind} onValueChange={setKind} options={KINDS} />
          </label>
          <Checkbox
            label={t("catalogue.video.subtitle_default")}
            checked={isDefault}
            onCheckedChange={(value) => setIsDefault(Boolean(value))}
          />
        </div>
      </Modal>
    </div>
  );
}

export default SubtitleSection;