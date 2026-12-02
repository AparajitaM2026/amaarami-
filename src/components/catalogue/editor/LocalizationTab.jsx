import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/DsButton";
import { Input, Textarea } from "@/components/ui/DsFields";
import { Badge } from "@/components/ui/DsBadge";
import { useLanguages } from "@/hooks/useCatalogueReference";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { catalogueService } from "@/services/catalogueService";
import { t } from "@/i18n";

const EMPTY = { language_code: "en", name: "", tagline: "", synopsis_short: "", synopsis_long: "" };

/** Per-language names and synopses. The English row is the review requirement. */
export function LocalizationTab({ title, canEdit }) {
  const languages = useLanguages();
  const [language, setLanguage] = useState("en");
  const [form, setForm] = useState(EMPTY);

  const save = useServiceMutation(catalogueService.upsertLocalization, {
    successMessageKey: "catalogue.localization.saved",
    invalidateKeys: [["catalogue", "title", title.id]],
  });

  const rows = title.localizations ?? [];

  useEffect(() => {
    const existing = rows.find((row) => row.language_code === language);
    setForm({
      language_code: language,
      name: existing?.name ?? "",
      tagline: existing?.tagline ?? "",
      synopsis_short: existing?.synopsis_short ?? "",
      synopsis_long: existing?.synopsis_long ?? "",
    });
  }, [language, title]);

  const set = (key) => (event) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {(languages.data?.items ?? []).map((row) => {
          const filled = rows.some((entry) => entry.language_code === row.code);
          return (
            <button
              key={row.code}
              type="button"
              onClick={() => setLanguage(row.code)}
              className={`rounded-full border px-3 py-1 text-[12px] transition-colors ${
                language === row.code
                  ? "border-brand bg-brand/15 text-ink"
                  : "border-line text-ink-muted hover:border-white/25 hover:text-ink"
              }`}
            >
              {row.name}
              {filled ? <span className="ms-1 text-brand">•</span> : null}
            </button>
          );
        })}
      </div>

      <Card className="rounded-card border-line bg-surface p-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-[13px] text-ink-muted">{t("catalogue.localization.name")}</span>
            <Input value={form.name} onChange={set("name")} disabled={!canEdit} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-[13px] text-ink-muted">{t("catalogue.localization.tagline")}</span>
            <Input value={form.tagline} onChange={set("tagline")} disabled={!canEdit} />
          </label>
          <label className="block space-y-1.5 sm:col-span-2">
            <span className="text-[13px] text-ink-muted">
              {t("catalogue.localization.synopsis_short")} · {form.synopsis_short.length}/160
            </span>
            <Textarea
              rows={2}
              maxLength={160}
              value={form.synopsis_short}
              onChange={set("synopsis_short")}
              disabled={!canEdit}
            />
          </label>
          <label className="block space-y-1.5 sm:col-span-2">
            <span className="text-[13px] text-ink-muted">
              {t("catalogue.localization.synopsis_long")} · {form.synopsis_long.length}/2000
            </span>
            <Textarea
              rows={6}
              maxLength={2000}
              value={form.synopsis_long}
              onChange={set("synopsis_long")}
              disabled={!canEdit}
            />
          </label>
        </div>
        <div className="mt-4 flex justify-end">
          <Button
            onClick={() => save.mutate({ id: title.id, ...form })}
            loading={save.isPending}
            disabled={!canEdit}
          >
            {t("common.save")}
          </Button>
        </div>
      </Card>

      <div className="flex flex-wrap gap-2">
        {rows.length === 0 ? (
          <p className="text-[13px] text-ink-subtle">{t("catalogue.localization.none")}</p>
        ) : (
          rows.map((row) => (
            <Badge key={row.id} variant={row.language_code === "en" ? "success" : "neutral"}>
              {row.language_code.toUpperCase()} · {row.name}
            </Badge>
          ))
        )}
      </div>
    </div>
  );
}

export default LocalizationTab;