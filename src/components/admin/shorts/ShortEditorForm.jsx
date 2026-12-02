import { useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/DsButton";
import { Input, Select, Switch, Textarea } from "@/components/ui/DsFields";
import { clockToSeconds, secondsToClock } from "@/components/admin/shorts/shortMeta";
import { shortsAdminService } from "@/services/shortsAdminService";
import { ShortTypeSelector } from "@/components/admin/shorts/ShortTypeSelector";
import { ShortRightsSection } from "@/components/admin/shorts/ShortRightsSection";
import { ShortCtaSection } from "@/components/admin/shorts/ShortCtaSection";
import { CheckList } from "@/components/admin/shorts/CheckList";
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
  options,
  disabled,
  onError,
  onAddSubtitle,
  onOptionsRefresh,
}) {
  const videoInput = useRef(null);
  const posterInput = useRef(null);
  const [busy, setBusy] = useState("");
  const [titleQuery, setTitleQuery] = useState("");
  const [titleResults, setTitleResults] = useState([]);

  const set = (patch) => setForm((current) => ({ ...current, ...patch }));
  const isOriginal = (form.short_type ?? "clip") === "original";

  /**
   * An original we make ourselves needs no paperwork: owner "Own production",
   * every country, rights from today with no expiry. The confirmation tick is
   * still the editor's own, so every publish carries an audited statement.
   */
  const changeType = async (value) => {
    if (value === (form.short_type ?? "clip")) return;
    set({ short_type: value });
    if (value !== "original" || form.rights_owner_id) return;
    try {
      const owner = await shortsAdminService.ensureOwnProduction();
      set({
        rights_owner_id: owner?.licensor_id ?? "",
        rights_start: form.rights_start || new Date().toISOString(),
        rights_end: "",
        allowed_countries: form.allowed_countries ?? [],
        blocked_countries: form.blocked_countries ?? [],
      });
      onOptionsRefresh?.();
    } catch (error) {
      onError(String(error?.message ?? "The rights owner could not be set up."));
    }
  };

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
        video_asset_id: "",
        duration_sec: Math.round(meta.duration),
        width: meta.width,
        height: meta.height,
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

  const addSubtitle = async (file) => {
    if (!file || !form.short_id) return;
    setBusy(t("admin.shorts.add_subtitle"));
    try {
      const { file_url: url } = await base44.integrations.Core.UploadPublicFile({ file });
      await onAddSubtitle?.({ file_url: url, language_code: form.subtitle_language || "en" });
    } finally {
      setBusy("");
    }
  };

  const searchTitles = async (value) => {
    setTitleQuery(value);
    if (value.trim().length < 2) return setTitleResults([]);
    const data = await base44.functions.invoke("shorts_admin", {
      action: "titles",
      input: { q: value },
    });
    setTitleResults(data?.titles ?? []);
  };

  return (
    <div className={disabled ? "pointer-events-none opacity-60" : ""}>
      <p className="mb-4 rounded-card border border-warning/40 bg-warning/10 px-3 py-2 text-[12px] text-warning">
        {t("admin.shorts.transcoding_note")}
      </p>

      <div className="mb-4">
        <ShortTypeSelector
          value={form.short_type ?? "clip"}
          disabled={disabled}
          onChange={changeType}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("admin.shorts.clip_title")}>
          <Input
            value={form.title ?? ""}
            maxLength={80}
            onChange={(event) => set({ title: event.target.value })}
          />
        </Field>

        <Field label={t("admin.shorts.language")}>
          <Select
            ariaLabel={t("admin.shorts.language")}
            value={form.language_id ?? ""}
            onValueChange={(value) => set({ language_id: value })}
            options={(options?.languages ?? []).map((row) => ({ value: row.id, label: row.name }))}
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

        <Field label={t("admin.shorts.upload_clip")} hint={`${form.duration_sec || 0}s · ${form.width || 0}×${form.height || 0}`}>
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

        {isOriginal ? null : (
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
                      set({ linked_title_id: row.id, maturity_rating_id: row.maturity_rating_id });
                      setTitleResults([]);
                      setTitleQuery(row.original_title);
                    }}
                  >
                    {row.original_title}
                    <span className="ms-2 text-ink-subtle">{row.status}</span>
                  </button>
                ))}
              </div>
            ) : null}
            {form.linked_title_id ? (
              <span className="block text-[12px] text-ink-subtle">
                {t("admin.shorts.linked_title")}: {form.linked_title_id.slice(0, 8)}…
              </span>
            ) : null}
          </Field>
        </div>
        )}

        {isOriginal ? null : (
          <Field label={t("admin.shorts.start_offset")}>
            <Input
              value={secondsToClock(form.start_offset_sec)}
              onChange={(event) => set({ start_offset_sec: clockToSeconds(event.target.value) })}
              placeholder="0:00"
              className="keep-ltr"
            />
          </Field>
        )}

        {isOriginal ? (
          <>
            <Field label={t("admin.shorts.series_name")}>
              <Input
                value={form.series_name ?? ""}
                maxLength={80}
                onChange={(event) => set({ series_name: event.target.value })}
              />
            </Field>
            <Field label={t("admin.shorts.episode_number")}>
              <Input
                type="number"
                min={0}
                value={form.episode_number ?? 0}
                onChange={(event) => set({ episode_number: Number(event.target.value) })}
              />
            </Field>
            <div className="sm:col-span-2 grid gap-4 sm:grid-cols-2">
              <CheckList
                label={t("admin.shorts.genres")}
                options={options?.genres ?? []}
                value={form.genre_ids ?? []}
                disabled={disabled}
                onChange={(value) => set({ genre_ids: value })}
              />
              <CheckList
                label={t("admin.shorts.tags")}
                options={options?.tags ?? []}
                value={form.tag_ids ?? []}
                disabled={disabled}
                onChange={(value) => set({ tag_ids: value })}
              />
            </div>
          </>
        ) : null}

        <Field label={t("admin.shorts.maturity")}>
          <Select
            ariaLabel={t("admin.shorts.maturity")}
            value={form.maturity_rating_id ?? ""}
            onValueChange={(value) => set({ maturity_rating_id: value })}
            options={(options?.ratings ?? []).map((row) => ({
              value: row.id,
              label: `${row.code} (${row.min_age}+)`,
            }))}
          />
        </Field>

        <Field label={t("admin.shorts.publish_at")}>
          <Input
            type="datetime-local"
            value={form.publish_local ?? ""}
            onChange={(event) => set({ publish_local: event.target.value })}
          />
        </Field>

        <div className="flex flex-col gap-3 pt-1">
          <Switch
            label={t("admin.shorts.featured")}
            checked={form.is_featured === true}
            onCheckedChange={(checked) => set({ is_featured: checked })}
          />
          {form.is_featured ? (
            <Field label={t("admin.shorts.featured_rank")}>
              <Input
                type="number"
                min={1}
                max={3}
                value={form.featured_rank ?? 1}
                onChange={(event) => set({ featured_rank: Number(event.target.value) })}
              />
            </Field>
          ) : null}
        </div>

        {form.short_id ? (
          <div className="sm:col-span-2">
            <Field label={t("admin.shorts.subtitles")}>
              <div className="flex items-center gap-2">
                <Select
                  ariaLabel={t("admin.shorts.language")}
                  value={form.subtitle_language ?? "en"}
                  onValueChange={(value) => set({ subtitle_language: value })}
                  options={(options?.languages ?? []).map((row) => ({
                    value: row.code || "en",
                    label: row.name,
                  }))}
                />
                <input
                  type="file"
                  accept=".vtt,.srt,text/vtt"
                  className="block w-full text-[12px] text-ink-muted file:me-2 file:rounded-field file:border file:border-line file:bg-surface-elevated file:px-3 file:py-1.5 file:text-[12px] file:text-ink"
                  onChange={(event) => addSubtitle(event.target.files?.[0])}
                />
              </div>
            </Field>
          </div>
        ) : null}
      </div>

      {isOriginal ? (
        <div className="mt-4 space-y-4">
          <ShortRightsSection form={form} set={set} options={options} disabled={disabled} />
          <ShortCtaSection form={form} set={set} options={options} disabled={disabled} />
        </div>
      ) : null}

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