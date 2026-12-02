import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  CalendarClock,
  Check,
  ChevronDown,
  Clapperboard,
  Lock,
  Play,
  Plus,
  Share2,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { EpisodeList } from "@/components/subscriber/EpisodeList";
import { ProgressBar } from "@/components/subscriber/ProgressBar";
import { ReminderButton } from "@/components/subscriber/ReminderButton";
import { useDiscoveryContext } from "@/hooks/useDiscoveryContext";
import { useHistory, useRatings, useWatchlist } from "@/hooks/useEngagement";
import { formatClock } from "@/domain/dates";
import { HeroSkeleton } from "@/components/subscriber/CatalogSkeletons";
import { TitleGrid } from "@/components/subscriber/TitleGrid";
import { TitleUnavailable } from "@/components/subscriber/TitleUnavailable";
import { TrailerModal } from "@/components/subscriber/TrailerModal";
import { MaturityBadge } from "@/components/subscriber/MaturityBadge";
import { ErrorState } from "@/components/ui/States";
import { Image } from "@/components/ui/image";
import { toast } from "@/components/ui/use-toast";
import { useCatalogTitle } from "@/hooks/useCatalogTitle";
import { formatLocal } from "@/domain/dates";
import { brand } from "@/config/brand";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

const HIDDEN_REASONS = ["not_available_in_country", "maturity", "not_published"];
const CAST_PREVIEW = 8;

const PILL_SECONDARY =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 text-sm font-semibold text-ink backdrop-blur-md transition-all duration-150 ease-out hover:border-white/50 hover:bg-white/20 active:scale-95 sm:h-12 sm:px-5";
const ROUND_ACTION =
  "inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/10 text-ink backdrop-blur-md transition-all duration-150 ease-out hover:border-white/50 hover:bg-white/20 active:scale-95 aria-pressed:border-brand/70 aria-pressed:bg-brand/15 aria-pressed:text-brand sm:h-12 sm:w-12";

/** Share the title page with the platform sheet, or copy its link. */
async function shareTitle(name) {
  if (typeof window === "undefined") return;
  const url = window.location.href;
  try {
    if (navigator.share) {
      await navigator.share({ title: name, url });
      return;
    }
    await navigator.clipboard.writeText(url);
    toast({ title: t("discovery.link_copied") });
  } catch {
    // The visitor dismissed the share sheet — nothing to report.
  }
}

/** Title detail: backdrop, meta line, synopsis, playback, cast and episodes. */
export function TitlePage({ slug }) {
  const navigate = useNavigate();
  const query = useCatalogTitle(slug);
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [showAllCast, setShowAllCast] = useState(false);
  const data = query.data;
  const { profileId, country } = useDiscoveryContext();
  const watchlist = useWatchlist(profileId, country);
  const ratings = useRatings(profileId);
  const history = useHistory(profileId, country);

  if (query.isPending) {
    return (
      <div className="pb-16">
        <HeroSkeleton />
      </div>
    );
  }

  if (query.isError) {
    const reason = query.error?.code === "not_found" ? query.error.message : "";
    if (HIDDEN_REASONS.includes(reason)) return <TitleUnavailable reason={reason} />;
    return (
      <div className="page-x page-top pb-16">
        <ErrorState message={query.error?.message} onRetry={query.refetch} />
      </div>
    );
  }

  const cast = data.cast ?? [];
  const visibleCast = showAllCast ? cast : cast.slice(0, CAST_PREVIEW);
  const genres = data.genres ?? [];
  const directors = data.directors ?? [];
  const progressRows = (history.query.data?.items ?? []).filter(
    (row) => row.title_id === data.title_id,
  );
  // Resume only from a real position (30 s in, before completion) — the same
  // rule the player and playback_start use.
  const resume =
    progressRows.find((row) => !row.is_completed && Number(row.position_sec) >= 30) ?? null;
  const progressById = new Map(progressRows.map((row) => [row.episode_id, row]));
  const inList = watchlist.inList(data.title_id);
  const vote = ratings.valueFor(data.title_id);
  const meta = [
    data.year,
    data.type === "series"
      ? t("discovery.seasons_count", { count: data.season_count })
      : data.runtime_min
        ? t("discovery.minutes", { count: data.runtime_min })
        : null,
    ...genres.slice(0, 3),
  ].filter(Boolean);
  const hasAbout = Boolean(data.synopsis_long || cast.length || directors.length || genres.length);

  const listButton = (
    <button
      type="button"
      aria-pressed={inList}
      aria-label={inList ? t("common.in_my_list") : t("common.add_to_list")}
      onClick={() => watchlist.mutation.mutate(data.title_id)}
      className={cn(PILL_SECONDARY, inList && "border-brand/60 text-brand")}
    >
      {inList ? <Check className="h-4 w-4" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
      <span className="hidden sm:inline">{inList ? t("common.in_my_list") : t("common.add_to_list")}</span>
    </button>
  );

  const shareButton = (
    <button
      type="button"
      aria-label={t("discovery.share")}
      title={t("discovery.share")}
      onClick={() => shareTitle(data.name)}
      className={ROUND_ACTION}
    >
      <Share2 className="h-4 w-4" aria-hidden="true" />
    </button>
  );

  return (
    <div className="pb-16">
      <section className="hero-frame relative isolate w-full overflow-hidden">
        <div className="absolute inset-0">
          {data.backdrop_url ? (
            <Image
              src={data.backdrop_url}
              alt=""
              fittingType="fill"
              focalPointY={0.2}
              className="h-full w-full animate-fade-in object-cover"
            />
          ) : (
            <div className="h-full w-full bg-[linear-gradient(140deg,#1d2133_0%,#12141c_55%,#0b0b0f_100%)]" />
          )}
        </div>
        <div className="scrim-top pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="scrim-start pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="scrim-bottom pointer-events-none absolute inset-0" aria-hidden="true" />

        <div className="page-x absolute inset-x-0 bottom-0 z-10 pb-8 sm:pb-12">
          <div className="max-w-[680px] animate-fade-up">
            {data.is_original ? (
              <p className="page-eyebrow mb-2.5 flex items-center gap-2">
                <span aria-hidden="true" className="h-3.5 w-1 rounded-full bg-brand" />
                {t("discovery.original_badge", { app_name: brand.app_name })}
              </p>
            ) : null}
            {data.logo_url ? (
              <Image
                src={data.logo_url}
                alt={data.name}
                fittingType="fit"
                className="mb-3 h-16 w-auto max-w-[320px] object-contain object-left drop-shadow-[0_4px_16px_rgba(0,0,0,0.9)] sm:h-20"
              />
            ) : (
              <h1 className="text-shadow-hero text-balance font-display text-[32px] font-extrabold leading-[1.03] tracking-[-0.03em] text-ink sm:text-[44px] md:text-[54px]">
                {data.name}
              </h1>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-2 text-[13px] font-medium text-white/80 sm:text-[14px]">
              <MaturityBadge rating={data.maturity_code} />
              {meta.map((part, index) => (
                <span key={String(part)} className="flex items-center gap-2.5">
                  {index > 0 ? <span aria-hidden="true" className="h-1 w-1 rounded-full bg-white/40" /> : null}
                  <span className="keep-ltr">{part}</span>
                </span>
              ))}
            </div>

            {data.synopsis_long ? (
              <p className="clamp-3 mt-4 max-w-[62ch] text-[14px] leading-relaxed text-white/80 sm:text-[16px]">
                {data.synopsis_long}
              </p>
            ) : null}

            <div className="mt-6 flex flex-wrap items-center gap-2.5 sm:mt-7 sm:gap-3">
              {data.is_upcoming ? (
                <>
                  <span className="inline-flex h-11 items-center gap-2 rounded-full border border-brand/40 bg-brand/10 px-5 text-sm font-semibold text-brand backdrop-blur-md sm:h-12">
                    <CalendarClock className="h-4 w-4" aria-hidden="true" />
                    {t("discovery.coming_on", {
                      date: formatLocal(data.release_date, { dateStyle: "long", timeStyle: null }),
                    })}
                  </span>
                  <ReminderButton titleId={data.title_id} size="md" className="rounded-full" />
                  {listButton}
                </>
              ) : data.is_locked ? (
                <>
                  <span className="inline-flex h-11 items-center gap-2 rounded-full border border-brand/40 bg-brand/10 px-5 text-sm font-semibold text-brand backdrop-blur-md sm:h-12">
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    {t("discovery.upgrade_to_watch")}
                  </span>
                  {listButton}
                </>
              ) : (
                <>
                  <div className="flex min-w-[168px] flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        navigate({
                          to: "/watch/$videoRef",
                          params: { videoRef: data.title_id },
                          search: resume?.episode_id ? { ep: resume.episode_id } : {},
                        })
                      }
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-brand px-7 text-[15px] font-bold text-brand-on shadow-[0_10px_30px_-8px_rgba(245,180,0,0.6)] transition-all duration-150 ease-out hover:scale-[1.03] hover:bg-brand-hover active:scale-95 sm:h-12"
                    >
                      <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                      {resume
                        ? resume.episode_label
                          ? t("discovery.resume_episode", { label: resume.episode_label })
                          : t("discovery.resume_from", {
                              time: formatClock(resume.position_sec),
                            })
                        : t("common.play")}
                    </button>
                    {resume ? (
                      <ProgressBar value={Number(resume.percent_watched)} className="h-1 bg-white/15" />
                    ) : null}
                  </div>
                  {listButton}
                  <button
                    type="button"
                    aria-label={t("discovery.rate_up")}
                    title={t("discovery.rate_up")}
                    className={ROUND_ACTION}
                    aria-pressed={vote === "up"}
                    onClick={() => ratings.mutation.mutate({ titleId: data.title_id, value: vote === "up" ? null : "up" })}
                  >
                    <ThumbsUp className={cn("h-4 w-4", vote === "up" && "fill-current")} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={t("discovery.rate_down")}
                    title={t("discovery.rate_down")}
                    className={ROUND_ACTION}
                    aria-pressed={vote === "down"}
                    onClick={() => ratings.mutation.mutate({ titleId: data.title_id, value: vote === "down" ? null : "down" })}
                  >
                    <ThumbsDown className={cn("h-4 w-4", vote === "down" && "fill-current")} aria-hidden="true" />
                  </button>
                </>
              )}
              {data.trailer_url ? (
                <button type="button" className={PILL_SECONDARY} onClick={() => setTrailerOpen(true)}>
                  <Clapperboard className="h-4 w-4" aria-hidden="true" />
                  {t("discovery.trailer")}
                </button>
              ) : null}
              {shareButton}
            </div>
          </div>
        </div>
      </section>

      <div className="page-x mt-8 space-y-12 sm:mt-10 sm:space-y-14">
        {data.type === "series" && data.seasons?.length ? (
          <EpisodeList
            seasons={data.seasons}
            progressById={progressById}
            playable={!data.is_upcoming && !data.is_locked}
            onPlayEpisode={(episodeId) =>
              navigate({
                to: "/watch/$videoRef",
                params: { videoRef: data.title_id },
                search: { ep: episodeId },
              })
            }
          />
        ) : null}

        {hasAbout ? (
          <section aria-labelledby="title-about" className="grid gap-8 border-t border-white/[0.06] pt-8 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] md:gap-14">
            <div className="min-w-0">
              <h2
                id="title-about"
                className="flex items-center gap-2.5 font-display text-[18px] font-semibold text-ink sm:text-[20px]"
              >
                <span aria-hidden="true" className="h-[0.95em] w-1 rounded-full bg-brand" />
                {t("discovery.about_title", { title: data.name })}
              </h2>
              {data.synopsis_long ? (
                <p className="mt-4 max-w-[70ch] text-[15px] leading-relaxed text-ink-muted">
                  {data.synopsis_long}
                </p>
              ) : null}
            </div>

            <dl className="min-w-0 space-y-5 text-[14px]">
              {cast.length ? (
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-subtle">
                    {t("discovery.cast")}
                  </dt>
                  <dd className="mt-2.5 flex flex-wrap gap-2">
                    {visibleCast.map((row, index) => (
                      <span
                        key={`${row.name}-${index}`}
                        className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[13px] text-ink"
                      >
                        {row.name}
                      </span>
                    ))}
                    {cast.length > CAST_PREVIEW ? (
                      <button
                        type="button"
                        onClick={() => setShowAllCast((current) => !current)}
                        className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[13px] font-medium text-brand hover:text-brand-hover"
                      >
                        {showAllCast ? t("discovery.less") : t("discovery.more")}
                        <ChevronDown
                          className={cn("h-3.5 w-3.5 transition-transform", showAllCast && "rotate-180")}
                          aria-hidden="true"
                        />
                      </button>
                    ) : null}
                  </dd>
                </div>
              ) : null}

              {directors.length ? (
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-subtle">
                    {t("discovery.directors")}
                  </dt>
                  <dd className="mt-1.5 text-ink">{directors.join(", ")}</dd>
                </div>
              ) : null}

              {genres.length ? (
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-subtle">
                    {t("discovery.genres")}
                  </dt>
                  <dd className="mt-1.5 text-ink">{genres.join(" · ")}</dd>
                </div>
              ) : null}
            </dl>
          </section>
        ) : null}

        {data.more_like_this?.length ? (
          <section className="space-y-5">
            <h2 className="flex items-center gap-2.5 font-display text-[18px] font-semibold text-ink sm:text-[20px]">
              <span aria-hidden="true" className="h-[0.95em] w-1 rounded-full bg-brand" />
              {t("discovery.more_like_this")}
            </h2>
            <TitleGrid items={data.more_like_this} />
          </section>
        ) : null}
      </div>

      <TrailerModal
        open={trailerOpen}
        onOpenChange={setTrailerOpen}
        url={data.trailer_url}
        title={`${data.name} — ${t("discovery.trailer")}`}
      />
    </div>
  );
}

export default TitlePage;
