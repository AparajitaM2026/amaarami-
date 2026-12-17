import { useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/DsButton";
import { Input, Textarea } from "@/components/ui/DsFields";
import { shortsAdminService } from "@/services/shortsAdminService";
import { t } from "@/i18n";

const MAX_BYTES = 200 * 1024 * 1024;
const MIN_SEC = 5;
const MAX_SEC = 90;

/** Reads duration and size straight from the chosen file. */
function probeVideo(file) {
  return new Promise((resolve, reject) => {
    const element = document.createElement("video");
    element.preload = "metadata";
    element.onloadedmetadata = () =>
      resolve({
        duration: element.duration,
        width: element.videoWidth,
        height: element.videoHeight,
      });
    element.onerror = () => reject(new Error("metadata"));
    element.src = URL.createObjectURL(file);
  });
}

function Field({ label, children, hint }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-[12px] font-medium text-ink-muted">{label}</span>
      {children}
      {hint ? <span className="block text-[12px] text-ink-subtle">{hint}</span> : null}
    </label>
  );
}

/** The clip form: upload with validation, linked title, workflow fields. */
export function ShortEditorForm({
  form,
  setForm,
  disabled,
  onError,
}) {
  const videoInput = useRef(null);
  const posterInput = useRef(null);
  const [busy, setBusy] = useState("");
  const [titleQuery, setTitleQuery] = useState("");
  const [titleResults, setTitleResults] = useState([]);

  const set = (patch) => setForm((current) => ({ ...current, ...patch }));

  const uploadClip = async (file) => {
    if (!file) return;
    setBusy(t("admin.shorts.upload_clip"));
    try {
      if (!/\.mp4$/i.test(file.name) && file.type !== "video/mp4") {
        throw new Error("An MP4 clip is required (H.264 video with AAC audio).");
      }
      if (file.size > MAX_BYTES) throw new Error(t("admin.shorts.error_size"));
      const meta = await probeVideo(file).catch(() => null);
      if (!meta) throw new Error("The clip's duration could not be read.");
      if (meta.duration < MIN_SEC || meta.duration > MAX_SEC) {
        throw new Error(t("admin.shorts.error_duration"));
      }
      const ratio = meta.height / meta.width;
      if (ratio < 1.6 || ratio > 1.9) throw new Error(t("admin.shorts.error_vertical"));
      const { file_url: url } = await base44.integrations.Core.UploadPublicFile({ file });
      set({
        video_file: url,
        duration_sec: Math.round(meta.duration),
      });
    } catch (error) {
      onError(String(error?.message ?? "The clip could not be uploaded."));
    } finally {
      setBusy("");
    }
  };

  const uploadPoster = async (file) => {
    if (!file) return;
    setBusy(t("admin.shorts.upload_poster"));
    try {
      const { file_url: url } = await base44.integrations.Core.UploadPublicFile({ file });
      set({ poster_image: url });
    } catch {
      onError(t("admin.shorts.error_poster"));
    } finally {
      setBusy("");
    }
  };

  const searchTitles = async (value) => {
    setTitleQuery(value);
    if (value.trim().length < 2) return setTitleResults([]);
    const data = await shortsAdminService.titles(value);
    setTitleResults(data?.titles ?? []);
  };

  return (
    <div className={disabled ? "pointer-events-none opacity-60" : ""}>
      <p className="mb-4 rounded-card border border-warning/40 bg-warning/10 px-3 py-2 text-[12px] text-warning">
        {t("admin.shorts.transcoding_note")}
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("admin.shorts.clip_title")}>
          <Input
            value={form.title ?? ""}
            maxLength={80}
            onChange={(event) => set({ title: event.target.value })}
          />
        </Field>

        <div className="sm:col-span-2">
          <Field label={t("admin.shorts.description")} hint={`${(form.description ?? "").length}/300`}>
            <Textarea
              rows={3}
              maxLength={300}
              value={form.description ?? ""}
              onChange={(event) => set({ description: event.target.value })}
            />
          </Field>
        </div>

        <Field label={t("admin.shorts.upload_clip")} hint={`${form.duration_sec || 0}s`}>
          <input
            ref={videoInput}
            type="file"
            accept="video/mp4"
            className="block w-full text-[12px] text-ink-muted file:me-2 file:rounded-field file:border file:border-line file:bg-surface-elevated file:px-3 file:py-1.5 file:text-[12px] file:text-ink"
            onChange={(event) => uploadClip(event.target.files?.[0])}
          />
        </Field>

        <Field label={t("admin.shorts.upload_poster")}>
          <input
            ref={posterInput}
            type="file"
            accept="image/*"
            className="block w-full text-[12px] text-ink-muted file:me-2 file:rounded-field file:border file:border-line file:bg-surface-elevated file:px-3 file:py-1.5 file:text-[12px] file:text-ink"
            onChange={(event) => uploadPoster(event.target.files?.[0])}
          />
        </Field>

        <div className="sm:col-span-2">
          <Field label={t("admin.shorts.linked_title")} hint={t("admin.shorts.select_title")}>
            <Input
              value={titleQuery}
              onChange={(event) => searchTitles(event.target.value)}
              placeholder={t("admin.shorts.linked_title")}
            />
            {titleResults.length ? (
              <div className="mt-1 max-h-40 overflow-y-auto rounded-field border border-line bg-surface-elevated">
                {titleResults.map((row) => (
                  <button
                    key={row.id}
                    type="button"
                    className="block w-full px-3 py-2 text-start text-[12px] text-ink hover:bg-white/10"
                    onClick={() => {
                      set({ linked_title_id: row.id, linked_title_name: row.original_title });
                      setTitleResults([]);
                      setTitleQuery("");
                    }}
                  >
                    {row.original_title}
                    <span className="ms-2 text-ink-subtle">{row.status}</span>
                  </button>
                ))}
              </div>
            ) : null}
            {form.linked_title_id ? (
              <span className="flex items-center gap-2 text-[12px] text-ink">
                {form.linked_title_name}
                <button
                  type="button"
                  className="text-ink-subtle underline underline-offset-4 hover:text-ink"
                  onClick={() => set({ linked_title_id: "", linked_title_name: "" })}
                >
                  {t("common.remove")}
                </button>
              </span>
            ) : null}
          </Field>
        </div>
      </div>

      {busy ? (
        <p className="mt-3 flex items-center gap-2 text-[12px] text-ink-muted">
          <Button size="sm" loading disabled>
            {busy}
          </Button>
        </p>
      ) : null}
    </div>
  );
}

export default ShortEditorForm;