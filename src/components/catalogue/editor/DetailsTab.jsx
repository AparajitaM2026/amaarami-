import { useEffect, useState } from "react";
import { Input, Select, Switch } from "@/components/ui/DsFields";
import { Button } from "@/components/ui/DsButton";
import { useLanguages, GENRES_KEY } from "@/hooks/useCatalogueReference";
import { useMaturityRatings } from "@/hooks/useMaturityRatings";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { catalogueService } from "@/services/catalogueService";
import { TITLE_TYPE } from "@/domain/enums";
import { formatLocal, toInstant, toLocalInputValue } from "@/domain/dates";
import { t } from "@/i18n";

const toIso = (value) => (value ? new Date(value).toISOString() : "");

/** Core metadata: title, slug, year, runtime, rating, language, times. */
export function DetailsTab({ title, canEdit }) {
  const languages = useLanguages();
  const ratings = useMaturityRatings();
  const [form, setForm] = useState({});
  const save = useServiceMutation(catalogueService.updateTitle, {
    successMessageKey: "catalogue.title.saved",
    invalidateKeys: [["catalogue", "title", title.id], GENRES_KEY],
  });

  useEffect(() => {
    setForm({
      original_title: title.original_title ?? "",
      slug: title.slug ?? "",
      release_year: title.release_year ?? "",
      runtime_min: title.runtime_min ?? "",
      maturity_rating_id: title.maturity_rating_id ?? "",
      original_language_code: title.original_language_code ?? "",
      is_original: title.is_original === true,
      intro_start_sec: title.intro_start_sec ?? "",
      intro_end_sec: title.intro_end_sec ?? "",
      credits_start_sec: title.credits_start_sec ?? "",
      publish_at: toLocalInputValue(title.publish_at),
      unpublish_at: toLocalInputValue(title.unpublish_at),
    });
  }, [title]);

  const set = (key) => (event) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = () =>
    save.mutate({
      id: title.id,
      original_title: form.original_title,
      slug: form.slug || undefined,
      release_year: form.release_year ? Number(form.release_year) : undefined,
      runtime_min: form.runtime_min ? Number(form.runtime_min) : undefined,
      maturity_rating_id: form.maturity_rating_id,
      original_language_code: form.original_language_code,
      is_original: form.is_original,
      intro_start_sec: form.intro_start_sec === "" ? undefined : Number(form.intro_start_sec),
      intro_end_sec: form.intro_end_sec === "" ? undefined : Number(form.intro_end_sec),
      credits_start_sec:
        form.credits_start_sec === "" ? undefined : Number(form.credits_start_sec),
      publish_at: form.publish_at ? toIso(form.publish_at) : "",
      unpublish_at: form.unpublish_at ? toIso(form.unpublish_at) : "",
    });

  const isMovie = title.type === TITLE_TYPE[0];
  // Ratings are shown by code only: "U/A 13+", never "in_ott U/A 13+".
  const ratingOptions = (ratings.data?.items ?? []).map((row) => ({
    value: row.id,
    label: row.code,
  }));

  // A published title dated in the future stays hidden until that date.
  const publishAt = toInstant(title.publish_at);
  const futurePublish =
    title.status === "published" && Number.isFinite(publishAt) && publishAt > Date.now();

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className="block space-y-1.5 sm:col-span-2">
          <span className="text-[13px] text-ink-muted">{t("catalogue.title.original_title")}</span>
          <Input value={form.original_title ?? ""} onChange={set("original_title")} disabled={!canEdit} />
        </label>
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.title.slug")}</span>
          <Input value={form.slug ?? ""} onChange={set("slug")} disabled={!canEdit} className="font-mono" />
        </label>
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.title.release_year")}</span>
          <Input value={form.release_year ?? ""} onChange={set("release_year")} disabled={!canEdit} inputMode="numeric" />
        </label>
        {isMovie ? (
          <label className="block space-y-1.5">
            <span className="text-[13px] text-ink-muted">{t("catalogue.title.runtime")}</span>
            <Input value={form.runtime_min ?? ""} onChange={set("runtime_min")} disabled={!canEdit} inputMode="numeric" />
          </label>
        ) : null}
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.title.maturity")}</span>
          <Select
            value={form.maturity_rating_id ?? ""}
            onValueChange={(value) => setForm((current) => ({ ...current, maturity_rating_id: value }))}
            options={ratingOptions}
            placeholder={t("catalogue.title.maturity_choose")}
            disabled={!canEdit}
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.title.original_language")}</span>
          <Select
            value={form.original_language_code ?? ""}
            onValueChange={(value) =>
              setForm((current) => ({ ...current, original_language_code: value }))
            }
            options={(languages.data?.items ?? []).map((row) => ({
              value: row.code,
              label: row.name,
            }))}
            placeholder={t("catalogue.title.language_choose")}
            disabled={!canEdit}
          />
        </label>
        <div className="flex items-end">
          <Switch
            checked={form.is_original === true}
            onCheckedChange={(checked) => setForm((current) => ({ ...current, is_original: checked }))}
            label={t("catalogue.title.is_original")}
            disabled={!canEdit}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.title.intro_start")}</span>
          <Input value={form.intro_start_sec ?? ""} onChange={set("intro_start_sec")} disabled={!canEdit} inputMode="numeric" />
        </label>
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.title.intro_end")}</span>
          <Input value={form.intro_end_sec ?? ""} onChange={set("intro_end_sec")} disabled={!canEdit} inputMode="numeric" />
        </label>
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.title.credits_start")}</span>
          <Input value={form.credits_start_sec ?? ""} onChange={set("credits_start_sec")} disabled={!canEdit} inputMode="numeric" />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.title.publish_at")}</span>
          <Input type="datetime-local" value={form.publish_at ?? ""} onChange={set("publish_at")} disabled={!canEdit} />
        </label>
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.title.unpublish_at")}</span>
          <Input type="datetime-local" value={form.unpublish_at ?? ""} onChange={set("unpublish_at")} disabled={!canEdit} />
        </label>
      </div>

      {futurePublish ? (
        <p
          role="status"
          className="rounded-field border border-warning/30 bg-warning/10 px-3.5 py-3 text-[13px] text-warning"
        >
          {t("catalogue.title.future_publish_notice", { date: formatLocal(title.publish_at) })}
        </p>
      ) : null}

      <div className="flex justify-end">
        <Button onClick={submit} loading={save.isPending} disabled={!canEdit}>
          {t("common.save")}
        </Button>
      </div>
    </div>
  );
}

export default DetailsTab;