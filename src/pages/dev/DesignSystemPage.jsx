import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { DevBadge } from "@/components/ui/DsBadge";
import { ControlsShowcase } from "@/pages/dev/ControlsShowcase";
import { DataShowcase } from "@/pages/dev/DataShowcase";
import { FeedbackShowcase } from "@/pages/dev/FeedbackShowcase";
import { OverlaysShowcase } from "@/pages/dev/OverlaysShowcase";
import { ServiceLayerShowcase } from "@/pages/dev/ServiceLayerShowcase";
import { SubscriberShowcase } from "@/pages/dev/SubscriberShowcase";
import { TokensShowcase } from "@/pages/dev/TokensShowcase";
import { brand } from "@/config/brand";
import { t } from "@/i18n";

function Section({ children }) {
  return <section className="border-t border-line pt-10">{children}</section>;
}

export function DesignSystemPage() {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-line bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-content items-center justify-between gap-4 px-4 md:px-8">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              aria-label={t("common.back_home")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition-colors duration-150 hover:bg-white/10 hover:text-ink"
            >
              <ArrowLeft className="h-[18px] w-[18px] rtl:rotate-180" aria-hidden="true" />
            </Link>
            <span className="font-display text-[13px] font-bold uppercase tracking-[0.22em] text-ink">
              {brand.wordmark}
            </span>
            <DevBadge className="hidden sm:inline-flex" />
          </div>
          <Link
            to="/admin"
            className="text-sm text-ink-muted transition-colors duration-150 hover:text-ink"
          >
            {t("admin.admin_home")}
          </Link>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-content px-4 py-10 md:px-8">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-d3 font-semibold text-ink">{t("ds.title")}</h1>
          <DevBadge className="sm:hidden" />
        </div>
        <p className="mt-2 max-w-2xl text-sm text-ink-muted">{t("ds.subtitle")}</p>

        <div className="mt-10 space-y-12">
          <TokensShowcase />
          <Section>
            <ControlsShowcase />
          </Section>
          <Section>
            <OverlaysShowcase />
          </Section>
          <Section>
            <FeedbackShowcase />
          </Section>
          <Section>
            <DataShowcase />
          </Section>
          <Section>
            <SubscriberShowcase />
          </Section>
          <Section>
            <ServiceLayerShowcase />
          </Section>
        </div>
      </main>
    </div>
  );
}

export default DesignSystemPage;