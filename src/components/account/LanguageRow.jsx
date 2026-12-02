import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { t } from "@/i18n";

/** The interface language row on the account overview. */
export function LanguageRow() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3">
      <dt className="text-[12px] uppercase tracking-[0.06em] text-ink-subtle">{t("language.label")}</dt>
      <dd>
        <LanguageSwitcher />
      </dd>
    </div>
  );
}

export default LanguageRow;