import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Play } from "lucide-react";
import { Badge } from "@/components/ui/DsBadge";
import { GridSkeleton } from "@/components/subscriber/CatalogSkeletons";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { FREE_ACCESS } from "@/config/access";
import { useActiveProfile } from "@/components/profile/ActiveProfileContext";
import { liveService } from "@/services/liveService";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/** Two-letter fallback for a channel with no logo or preview clip. */
function initials(name = "") {
  const words = String(name).trim().split(/\s+/).filter(Boolean);
  if (words.length > 1) return (words[0][0] + words[1][0]).toUpperCase();
  return String(name).slice(0, 2).toUpperCase();
}

/** A 16:9 channel card in the same style as the New & Popular title cards. */
function ChannelCard({ channel, onOpen }) {
  const [clipFailed, setClipFailed] = useState(false);
  const showClip = channel.preview_url && !clipFailed;
  const locked = channel.access !== "playable";

  return (
    <button
      type="button"
      onClick={() => onOpen(channel)}
      aria-label={channel.name}
      className="group/card block w-full text-start focus-visible:outline-none"
    >
      <div
        className={cn(
          "relative aspect-video overflow-hidden rounded-lg bg-surface ring-1 ring-white/[0.06] transition-[transform,box-shadow] duration-250 ease-out",
          "group-hover/card:ring-white/25 group-focus-visible/card:ring-brand/70",
        )}
      >
        <div className="h-full w-full transition-transform duration-500 ease-out group-hover/card:scale-[1.04]">
          {showClip ? (
            <video
              src={channel.preview_url}
              poster={channel.logo || undefined}
              className="h-full w-full object-cover"
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              onError={() => setClipFailed(true)}
            />
          ) : channel.logo ? (
            <img src={channel.logo} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#2a2112] via-[#15151c] to-[#0b0b0f] font-display text-4xl font-extrabold text-brand/80">
              {initials(channel.name)}
            </span>
          )}
        </div>

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20" />

        <span className="absolute start-2 top-2 z-[2] inline-flex items-center gap-1 rounded-[4px] bg-[#e50914] px-1.5 py-[3px] text-[10px] font-bold uppercase leading-none tracking-[0.12em] text-white shadow-[0_4px_12px_rgba(0,0,0,0.45)]">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
          {t("live.live")}
        </span>

        {channel.logo && showClip ? (
          <img
            src={channel.logo}
            alt=""
            className="absolute end-2 top-2 z-[2] h-8 w-8 rounded-md bg-black/50 object-contain p-0.5"
          />
        ) : null}

        {locked ? null : (
          <span className="absolute inset-0 z-[2] flex items-center justify-center opacity-0 transition-opacity duration-200 group-hover/card:opacity-100 group-focus-visible/card:opacity-100">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand text-brand-on shadow-[0_4px_16px_rgba(245,180,0,0.45)]">
              <Play className="ms-0.5 h-5 w-5 fill-current" aria-hidden="true" />
            </span>
          </span>
        )}
      </div>

      <div className="mt-2.5 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold text-ink">{channel.name}</p>
          <p className="mt-0.5 truncate text-[12.5px] text-ink-subtle">
            {channel.now?.title || t("live.guide.live_programming")}
          </p>
        </div>
        {channel.category ? (
          <span className="mt-0.5 shrink-0 rounded-[4px] border border-white/15 px-1.5 py-0.5 text-[11px] text-ink-muted">
            {t(`live.category.${channel.category}`)}
          </span>
        ) : null}
      </div>
    </button>
  );
}

/**
 * /live — every channel as a 16:9 card, laid out like New & Popular.
 * Kids profiles only ever receive kids channels from the backend.
 */
export function LiveGuidePage() {
  const navigate = useNavigate();
  const { activeProfile } = useActiveProfile();
  const [category, setCategory] = useState("all");

  const query = useQuery({
    queryKey: ["live", "guide", activeProfile?.id ?? ""],
    queryFn: () => liveService.guide({ profile_id: activeProfile?.id }),
  });

  const channels = useMemo(
    () => (Array.isArray(query.data?.channels) ? query.data.channels : []),
    [query.data],
  );
  const categories = Array.isArray(query.data?.categories) ? query.data.categories : [];
  const tabs = [{ value: "all", label: t("live.guide.all") }].concat(
    categories.length > 1 ? categories.map((key) => ({ value: key, label: t(`live.category.${key}`) })) : [],
  );
  const visible = useMemo(
    () => (category === "all" ? channels : channels.filter((row) => row.category === category)),
    [channels, category],
  );

  const open = (channel) => {
    if (FREE_ACCESS || channel.access === "playable") {
      navigate({ to: "/live/$slug", params: { slug: channel.slug } });
      return;
    }
    navigate({ to: channel.access === "subscribe" ? "/signup" : "/plans" });
  };

  return (
    <div className="pb-16">
      <header className="page-x page-top flex flex-wrap items-end justify-between gap-3 pb-5 sm:pb-6">
        <div>
          <h1 className="page-title">{t("live.guide.title")}</h1>
          <p className="mt-1.5 max-w-xl text-sm text-ink-muted sm:text-[15px]">{t("live.guide.subtitle")}</p>
        </div>
        {query.data?.kids_profile ? <Badge variant="info">{t("live.kids_only")}</Badge> : null}
      </header>

      <div className="page-x sticky top-[var(--header-h)] z-30 mb-6 sm:static">
        <div
          role="tablist"
          aria-label={t("live.guide.title")}
          className="no-scrollbar glass inline-flex max-w-full gap-1 overflow-x-auto rounded-full border border-white/[0.08] p-1 sm:bg-[#15151c]/80"
        >
          {tabs.map((item) => (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={category === item.value}
              onClick={() => setCategory(item.value)}
              className={cn("tab-pill", category !== item.value && "hover:bg-white/[0.06]")}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="page-x">
        {query.isPending ? <GridSkeleton landscape count={4} /> : null}

        {query.isError ? (
          <ErrorState message={query.error?.message ?? t("live.guide.error")} onRetry={query.refetch} />
        ) : null}

        {query.isSuccess && !visible.length ? <EmptyState title={t("live.guide.empty")} /> : null}

        {visible.length ? (
          <ul className="grid grid-cols-1 gap-x-4 gap-y-7 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {visible.map((channel) => (
              <li key={channel.id}>
                <ChannelCard channel={channel} onOpen={open} />
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}

export default LiveGuidePage;
