import { useLanguage } from "@/i18n/LanguageProvider";
import { cn } from "@/lib/utils";
import { Languages } from "lucide-react";

export function LanguageSwitcher({ className }) {
  const { language, setLanguage, isLoading } = useLanguage();
  const isBengali = language === "bn";

  const toggleLanguage = () => {
    const nextLang = isBengali ? "en" : "bn";
    setLanguage(nextLang);
  };

  return (
    <button
      type="button"
      onClick={toggleLanguage}
      disabled={isLoading}
      aria-label="Toggle language between English and Bengali"
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-full border border-white/20 bg-surface/50 px-2.5 text-[12px] font-semibold transition-all duration-150 hover:border-brand hover:bg-surface-elevated active:scale-95",
        isBengali ? "text-brand border-brand/50 bg-brand/10" : "text-ink",
        className,
      )}
      title={isBengali ? "Switch to English" : "বাংলা ভাষায় দেখুন"}
    >
      <Languages className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{isBengali ? "বাংলা" : "EN"}</span>
    </button>
  );
}

export default LanguageSwitcher;
