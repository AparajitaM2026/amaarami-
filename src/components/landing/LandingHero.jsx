import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { Input } from "@/components/ui/DsFields";
import { Image } from "@/components/ui/image";
import { SAMPLE_HERO_IMAGES } from "@/pages/dev/sampleData";
import { t } from "@/i18n";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The visitor's full-bleed hero with the sign-up email capture. */
export function LandingHero() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");

  function submit(event) {
    event.preventDefault();
    const value = email.trim();
    if (value && !EMAIL.test(value)) {
      setError(t("landing.email_invalid"));
      return;
    }
    setError("");
    navigate({ to: "/signup", search: { email: value } });
  }

  return (
    <section className="relative min-h-[80vh] w-full overflow-hidden">
      <Image
        src={SAMPLE_HERO_IMAGES[0]}
        alt=""
        className="absolute inset-0 h-full w-full"
        fittingType="fill"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-background/30" />
      <div className="scrim-start absolute inset-0" aria-hidden="true" />

      <div className="page-x relative flex min-h-[80vh] max-w-3xl flex-col justify-end pb-16 pt-24 sm:pb-20">
        <p className="mb-3 text-[12px] font-semibold uppercase tracking-[0.14em] text-brand">
          {t("landing.eyebrow")}
        </p>
        <h1 className="font-display text-d3 font-semibold text-ink text-shadow-hero sm:text-d2 lg:text-d1">
          {t("landing.headline")}
        </h1>
        <p className="mt-4 max-w-xl text-body-lg text-ink-muted">{t("landing.subline")}</p>

        <form onSubmit={submit} className="mt-7 flex w-full max-w-lg flex-col gap-2 sm:flex-row">
          <div className="flex-1">
            <label htmlFor="landing-email" className="sr-only">
              {t("auth.email")}
            </label>
            <Input
              id="landing-email"
              type="email"
              autoComplete="email"
              placeholder={t("auth.email_placeholder")}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <Button type="submit" size="lg" className="shrink-0">
            <Play className="h-4 w-4" aria-hidden="true" />
            {t("landing.get_started")}
          </Button>
        </form>
        {error ? (
          <p role="alert" className="mt-2 text-[12px] text-danger">
            {error}
          </p>
        ) : null}
        <p className="mt-3 text-[12px] text-ink-subtle">{t("landing.cta_note")}</p>
      </div>
    </section>
  );
}

export default LandingHero;