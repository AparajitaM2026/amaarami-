import { useState } from "react";
import { Check, Play } from "lucide-react";
import { Image } from "@/components/ui/image";
import { ProgressBar } from "@/components/subscriber/ProgressBar";
import { Select } from "@/components/ui/DsFields";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/** A synopsis longer than this gets a "More" toggle. */
const CLAMP_AT = 140;

/**
 * Season dropdown plus the episode list of the chosen season.
 * Each row carries its own progress and a ✓ once completed.
 */
export function EpisodeList({ seasons = [], progressById = new Map(), playable = false, onPlayEpisode }) {
  const [seasonId, setSeasonId] = useState(seasons[0]?.id ?? "");
  const [expanded, setExpanded] = useState({});
  const season = seasons.find((row) => row.id === seasonId) ?? seasons[0];

  if (!seasons.length) return null;

  const toggle = (id) => setExpanded((current) => ({ ...current, [id]: !current[id] }));
  const canPlay = playable && Boolean(onPlayEpisode);

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2.5 font-display text-[18px] font-semibold text-ink sm:text-[20px]">
          <span aria-hidden="true" className="h-[0.95em] w-1 rounded-full bg-brand" />
          {t("discovery.episodes")}
        </h2>
        {seasons.length > 1 ? (
          <div className="w-48">
            <Select
              value={season?.id ?? ""}
              onValueChange={setSeasonId}
              options={seasons.map((row) => ({
                value: row.id,
                label: row.name || t("discovery.season_x", { number: row.season_number }),
              }))}
            />
          </div>
        ) : null}
      </div>

      <ul className="space-y-2">
        {(season?.episodes ?? []).map((episode) => {
          const progress = progressById.get(episode.id);
          return (
            <li
              key={episode.id}
              className="group/ep flex flex-col gap-3 rounded-xl border border-transparent p-2 transition-colors duration-150 hover:border-white/[0.08] hover:bg-white/[0.03] sm:flex-row sm:items-center sm:gap-5 sm:p-3"
            >
              <span
                aria-hidden="true"
                className="hidden w-8 shrink-0 text-center font-display text-[24px] font-bold text-ink-subtle transition-colors group-hover/ep:text-ink md:block"
              >
                {episode.episode_number}
              </span>

              <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-lg bg-surface-elevated ring-1 ring-white/[0.06] sm:w-[220px]">
                {episode.thumbnail_url ? (
                  <Image src={episode.thumbnail_url} alt="" className="h-full w-full object-cover" />
                ) : null}
                <span className="absolute start-2 top-2 rounded-[4px] bg-black/65 px-1.5 py-[3px] text-[11px] font-semibold leading-none text-ink backdrop-blur-sm md:hidden">
                  {episode.episode_number}
                </span>
                {canPlay ? (
                  <button
                    type="button"
                    onClick={() => onPlayEpisode(episode.id)}
                    aria-label={`${t("common.play")} ${episode.name}`}
                    className="absolute inset-0 flex items-center justify-center bg-black/25 opacity-0 transition-opacity duration-150 group-hover/ep:opacity-100 focus-visible:opacity-100"
                  >
                    <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/70 bg-black/50 text-white backdrop-blur-sm">
                      <Play className="ms-0.5 h-4 w-4 fill-current" aria-hidden="true" />
                    </span>
                  </button>
                ) : null}
                {progress ? (
                  <ProgressBar
                    value={Number(progress.percent_watched)}
                    className="absolute bottom-0 start-0 end-0 h-[3px] rounded-none bg-white/20"
                    barClassName="rounded-none"
                  />
                ) : null}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <p className="text-[15px] font-semibold text-ink">
                    <span className="md:hidden">{episode.episode_number}. </span>
                    {episode.name}
                  </p>
                  {episode.runtime_min ? (
                    <span className="text-[12px] font-medium text-ink-subtle">
                      {t("discovery.minutes", { count: episode.runtime_min })}
                    </span>
                  ) : null}
                  {progress?.is_completed ? (
                    <span className="inline-flex items-center gap-1 text-[12px] font-medium text-success">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      {t("discovery.watched")}
                    </span>
                  ) : null}
                  {canPlay ? (
                    <button
                      type="button"
                      onClick={() => onPlayEpisode(episode.id)}
                      className="ms-auto inline-flex h-8 items-center gap-1.5 rounded-full bg-brand px-3.5 text-[12px] font-bold text-brand-on transition-colors hover:bg-brand-hover sm:opacity-0 sm:transition-opacity sm:group-hover/ep:opacity-100 sm:focus-visible:opacity-100"
                    >
                      <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                      {t("common.play")}
                    </button>
                  ) : null}
                </div>
                {episode.synopsis ? (
                  <>
                    <p
                      className={cn(
                        "mt-1.5 max-w-[80ch] text-[13px] leading-relaxed text-ink-muted",
                        !expanded[episode.id] && "clamp-2",
                      )}
                    >
                      {episode.synopsis}
                    </p>
                    {episode.synopsis.length > CLAMP_AT ? (
                      <button
                        type="button"
                        onClick={() => toggle(episode.id)}
                        className="mt-1 text-[12px] font-medium text-brand"
                      >
                        {expanded[episode.id] ? t("discovery.less") : t("discovery.more")}
                      </button>
                    ) : null}
                  </>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default EpisodeList;
