import { Link } from "@tanstack/react-router";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { brand } from "@/config/brand";
import { t } from "@/i18n";

const COPYRIGHT_YEAR = new Date().getFullYear();

const FOOTER_LINKS = [
  { to: "/help", labelKey: "footer.help" },
  { to: "/legal/privacy", labelKey: "footer.privacy" },
  { to: "/legal/terms", labelKey: "footer.terms" },
  { to: "/legal/refund", labelKey: "footer.refund" },
  { to: "/legal/grievance", labelKey: "footer.grievance" },
  { to: "/legal/cookies", labelKey: "footer.cookies" },
];

export function SubscriberFooter() {
  return (
    <footer className="relative mt-8 border-t border-white/[0.06] bg-background">
      {/* A thin gold hairline fading out from the start edge. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-brand/50 via-brand/10 to-transparent rtl:bg-gradient-to-l"
      />
      <div className="page-x pb-24 pt-12 sm:pb-12">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <Link
            to="/"
            aria-label={brand.app_name}
            className="flex items-center gap-2 font-display text-[14px] font-extrabold uppercase tracking-[0.24em] text-ink"
          >
            <span aria-hidden="true" className="h-5 w-1.5 rounded-full bg-brand" />
            {brand.wordmark}
          </Link>

          <nav
            aria-label="Footer"
            className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-3 md:flex md:flex-wrap md:justify-end md:gap-x-7"
          >
            {FOOTER_LINKS.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="text-[13px] text-ink-muted transition-colors duration-150 hover:text-brand"
              >
                {t(link.labelKey)}
              </Link>
            ))}
          </nav>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.06] pt-6">
          <LanguageSwitcher />
          <p className="text-[12px] text-ink-subtle">
            {t("footer.copyright", { year: COPYRIGHT_YEAR, app_name: brand.app_name })}
          </p>
        </div>
      </div>
    </footer>
  );
}

export default SubscriberFooter;
