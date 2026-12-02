import { ChevronDown, Globe } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLanguage } from "@/i18n/LanguageProvider";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/**
 * The interface language picker. Each language is named in its own script and
 * carries its own lang/dir, so the list itself already shows which way it
 * reads. Switching applies immediately — no reload.
 */
export function LanguageSwitcher({ className, variant = "select" }) {
  const { language, languages, setLanguage, meta } = useLanguage();

  if (languages.length < 2) return null;

  if (variant === "chips") {
    return (
      <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
        <Globe className="h-3.5 w-3.5 text-ink-subtle" aria-hidden="true" />
        {languages.map((item) => (
          <button
            key={item.code}
            type="button"
            lang={item.code}
            dir={item.dir}
            aria-pressed={item.code === language}
            onClick={() => setLanguage(item.code)}
            className={cn(
              "rounded-full border px-2.5 py-1 text-[12px] transition-colors duration-150",
              item.code === language
                ? "border-brand bg-brand/15 text-ink"
                : "border-line text-ink-muted hover:border-white/25 hover:text-ink",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t("language.change", { language: meta.label })}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-field px-2 py-1 text-[13px] text-ink-muted transition-colors duration-150 hover:bg-white/10 hover:text-ink",
            className,
          )}
        >
          <Globe className="h-3.5 w-3.5" aria-hidden="true" />
          <span lang={language} dir={meta.dir}>{meta.label}</span>
          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44 border-line bg-surface-elevated text-ink">
        {languages.map((item) => (
          <DropdownMenuItem
            key={item.code}
            lang={item.code}
            dir={item.dir}
            onSelect={() => setLanguage(item.code)}
            className={cn(
              "text-sm focus:bg-white/10",
              item.code === language ? "text-brand" : "text-ink",
            )}
          >
            {item.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default LanguageSwitcher;