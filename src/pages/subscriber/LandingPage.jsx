import { LandingFaq } from "@/components/landing/LandingFaq";
import { LandingFeatures } from "@/components/landing/LandingFeatures";
import { LandingHero } from "@/components/landing/LandingHero";
import { t } from "@/i18n";

/** "/" for a signed-out visitor. Signed-in users get the home page instead. */
export function LandingPage() {
  return (
    <div>
      <LandingHero />
      <LandingFeatures />
      <LandingFaq />
      <p className="page-x pb-10 text-[12px] text-ink-subtle">{t("landing.legal_note")}</p>
    </div>
  );
}

export default LandingPage;