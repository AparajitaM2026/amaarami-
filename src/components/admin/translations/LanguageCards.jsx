import { Badge } from "@/components/ui/DsBadge";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";
import { ENGLISH_COUNT } from "@/i18n/catalog";

/** One card per offered language: how complete its translation is. */
export function LanguageCards({ languages, stats, selected, onSelect }) {
  const byLanguage = new Map((stats?.languages ?? []).map((row) => [row.language, row]));
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {languages.map((language) => {
        const row = byLanguage.get(language.code) ?? { translated: 0, draft: 0, reviewed: 0 };
        const missing = Math.max(ENGLISH_COUNT - row.translated, 0);
        const percent = ENGLISH_COUNT ? Math.round((row.reviewed / ENGLISH_COUNT) * 100) : 0;
        const covered = ENGLISH_COUNT
          ? Math.round(((row.reviewed + row.draft) / ENGLISH_COUNT) * 100)
          : 0;
        const active = selected === language.code;
        return (
          <li key={language.code}>
            <button
              type="button"
              onClick={() => onSelect(language.code)}
              aria-pressed={active}
              className={cn(
                "w-full rounded-card border p-4 text-start transition-colors duration-150",
                active
                  ? "border-brand bg-brand/10"
                  : "border-line bg-surface hover:border-white/25 hover:bg-white/5",
              )}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-display text-[16px] font-semibold text-ink">{language.label}</span>
                <span className="text-[12px] text-ink-subtle" dir="ltr">
                  {language.code.toUpperCase()}
                </span>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="flex h-full">
                  <span className="h-full bg-success" style={{ width: `${percent}%` }} />
                  <span className="h-full bg-warning" style={{ width: `${Math.max(covered - percent, 0)}%` }} />
                </div>
              </div>
              <p className="mt-2 text-[12px] text-ink-muted" dir="ltr">
                {t("adminI18n.card.line", {
                  percent: covered,
                  reviewed: row.reviewed,
                  draft: row.draft,
                  missing,
                })}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge variant="success">{t("adminI18n.status.reviewed")} {row.reviewed}</Badge>
                <Badge variant="warning">{t("adminI18n.status.draft")} {row.draft}</Badge>
                <Badge variant="neutral">{t("adminI18n.status.missing")} {missing}</Badge>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export default LanguageCards;