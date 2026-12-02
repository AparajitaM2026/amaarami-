import { ContentRow, CARD_WIDTH } from "@/components/subscriber/ContentRow";
import { HeroBanner } from "@/components/subscriber/HeroBanner";
import { LandscapeCard } from "@/components/subscriber/LandscapeCard";
import { MaturityBadge } from "@/components/subscriber/MaturityBadge";
import { PosterCard } from "@/components/subscriber/PosterCard";
import { ProgressBar } from "@/components/subscriber/ProgressBar";
import { SAMPLE_HERO, SAMPLE_LANDSCAPE, SAMPLE_POSTERS } from "@/pages/dev/sampleData";
import { MATURITY_RATINGS } from "@/domain/enums";
import { t } from "@/i18n";

export function SubscriberShowcase() {
  return (
    <div className="space-y-10">
      <section className="space-y-4">
        <h2 className="font-display text-[20px] font-semibold text-ink">{t("ds.subscriber")}</h2>
        <div className="flex flex-wrap gap-4">
          {SAMPLE_POSTERS.slice(0, 3).map((item) => (
            <PosterCard
              key={item.id}
              title={item.title}
              year={item.year}
              maturity={item.maturity}
              badge={item.badge}
              className={CARD_WIDTH.poster}
            />
          ))}
          <PosterCard
            title="Low Tide"
            year="2024"
            maturity="sixteen_plus"
            locked
            className={CARD_WIDTH.poster}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {Object.values(MATURITY_RATINGS).map((rating) => (
            <MaturityBadge key={rating} rating={rating} />
          ))}
          <div className="w-40">
            <ProgressBar value={48} />
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-[20px] font-semibold text-ink capitalize">
          {t("rows.continue_watching")}
        </h2>
        <div className="flex flex-wrap gap-4">
          {SAMPLE_LANDSCAPE.slice(0, 2).map((item) => (
            <LandscapeCard
              key={item.id}
              title={item.title}
              subtitle={item.subtitle}
              progress={item.progress}
              className={CARD_WIDTH.landscape}
            />
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-[20px] font-semibold text-ink">Rows</h2>
        <div className="-mx-[var(--page-x)] space-y-8">
          <ContentRow title={t("rows.trending")} seeAllTo="/new">
            {SAMPLE_POSTERS.slice(0, 4).map((item) => (
              <PosterCard
                key={item.id}
                title={item.title}
                year={item.year}
                maturity={item.maturity}
                badge={item.badge}
                className={CARD_WIDTH.poster}
              />
            ))}
          </ContentRow>
          <ContentRow title={`${t("rows.new_on_service")} · ${t("ds.loading")}`} loading />
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-[20px] font-semibold text-ink">
          {t("ds.subscriber")} · hero
        </h2>
        <div className="-mx-[var(--page-x)] overflow-hidden rounded-card">
          <HeroBanner slides={SAMPLE_HERO} />
        </div>
      </section>
    </div>
  );
}

export default SubscriberShowcase;