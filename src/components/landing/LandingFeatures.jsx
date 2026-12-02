import { MonitorPlay, Users, XCircle } from "lucide-react";
import { t } from "@/i18n";

const FEATURES = [
  { key: "anywhere", Icon: MonitorPlay },
  { key: "profiles", Icon: Users },
  { key: "cancel", Icon: XCircle },
];

/** Three feature blocks under the landing hero. */
export function LandingFeatures() {
  return (
    <section className="page-x py-14 sm:py-20">
      <div className="grid gap-6 md:grid-cols-3">
        {FEATURES.map(({ key, Icon }) => (
          <div key={key} className="rounded-card border border-line bg-surface p-6">
            <span className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-full bg-brand/15 text-brand">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="font-display text-[18px] font-semibold text-ink">
              {t(`landing.features.${key}.title`)}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              {t(`landing.features.${key}.body`)}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

export default LandingFeatures;