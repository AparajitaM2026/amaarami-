import { Link } from "@tanstack/react-router";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { SELLS_PLANS } from "@/config/access";
import { brand } from "@/config/brand";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { t } from "@/i18n";

const LEGAL_LINKS = [
  { to: "/legal/terms", labelKey: "footer.terms" },
  { to: "/legal/privacy", labelKey: "footer.privacy" },
  ...(!SELLS_PLANS
    ? []
    : [
        { to: "/legal/billing", labelKey: "footer.billing" },
        { to: "/legal/refund", labelKey: "footer.refund" },
      ]),
  { to: "/legal/cookies", labelKey: "footer.cookies" },
  { to: "/legal/advertising", labelKey: "footer.advertising" },
  { to: "/legal/content", labelKey: "footer.content" },
  { to: "/legal/copyright", labelKey: "footer.copyright_policy" },
  { to: "/legal/grievance", labelKey: "footer.grievance" },
];

const LINK_CLASS = "text-[13px] text-ink-muted transition-colors duration-150 hover:text-brand";

export function SubscriberFooter() {
  // Read per render: the server's clock stands at 1970 while modules load.
  const year = new Date().getFullYear();
  return (
    <footer className="relative mt-8 border-t border-white/[0.06] bg-background">
      {/* A thin gold hairline fading out from the start edge. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-brand/50 via-brand/10 to-transparent rtl:bg-gradient-to-l"
      />
      <div className="page-x pb-24 pt-12 sm:pb-12">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div className="flex flex-col gap-3">
            <Link
              to="/"
              aria-label={brand.app_name}
              className="flex items-center gap-2"
            >
              <BrandLogo className="h-9 sm:h-10" />
            </Link>
            <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1">
              <Link to="/about" className={LINK_CLASS}>
                About Us
              </Link>
              <Link to="/contact" className={LINK_CLASS}>
                Contact
              </Link>
              <Link to="/help" className={LINK_CLASS}>
                {t("footer.help")}
              </Link>
            </div>
          </div>

          <nav aria-labelledby="footer-legal-heading" className="md:max-w-3xl">
            <p
              id="footer-legal-heading"
              className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-subtle"
            >
              {t("footer.legal_heading")}
            </p>
            <ul className="mt-4 grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-3">
              {LEGAL_LINKS.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className={LINK_CLASS}>
                    {t(link.labelKey)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.06] pt-6">
          <LanguageSwitcher />
          <p className="text-[12px] text-ink-subtle">
            © {year} OTT Arabia FZ-LLC. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}

export default SubscriberFooter;
