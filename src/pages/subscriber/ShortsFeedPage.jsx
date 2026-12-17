import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ChevronDown, ChevronUp } from "lucide-react";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { ShortSlide } from "@/components/subscriber/shorts/ShortSlide";
import { configureShortEvents, flushShortEvents, trackShort } from "@/components/subscriber/shorts/shortEvents";
import { useActiveProfile } from "@/components/profile/ActiveProfileContext";
import { useAuth } from "@/lib/AuthContext";
import { shortsService } from "@/services/shortsService";
import { toast } from "@/components/ui/use-toast";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { t } from "@/i18n";

const ANON_KEY = "cv.shorts.anonymous";
const FEED_PAGE_SIZE = 10;

/** Unmuted once means unmuted for the rest of the session. */
let sessionMuted = true;

function readAnonymousId() {
  try {
    const existing = window.localStorage.getItem(ANON_KEY);
    if (existing) return existing;
    const created = `anon-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
    window.localStorage.setItem(ANON_KEY, created);
    return created;
  } catch {
    return "";
  }
}

export function ShortsFeedPage({ initialShortId = "", initialSeries = "" }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isAuthenticated, isLoadingAuth } = useAuth();
  const { activeProfile, isLoading } = useActiveProfile();
  const [anonymousId, setAnonymousId] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState(sessionMuted);
  const [captionsOn, setCaptionsOn] = useState(false);
  const [overrides, setOverrides] = useState({});
  const containerRef = useRef(null);
  const slideRefs = useRef([]);
  const deepLinked = useRef(false);

  useEffect(() => {
    const id = readAnonymousId();
    setAnonymousId(id);
    configureShortEvents({ profileId: activeProfile?.id ?? "", anonymousId: id });
  }, [activeProfile?.id]);

  const query = useInfiniteQuery({
    queryKey: ["shorts-feed", activeProfile?.id ?? "guest", anonymousId, initialSeries, initialShortId],
    enabled: !isLoading && !isLoadingAuth,
    initialPageParam: "",
    queryFn: ({ pageParam }) =>
      shortsService.feed({
        cursor: pageParam,
        page_size: FEED_PAGE_SIZE,
        profile_id: activeProfile?.id,
        anonymous_id: anonymousId,
        series: initialSeries || undefined,
        short_id: !pageParam && initialShortId ? initialShortId : undefined,
      }),
    getNextPageParam: (lastPage) => lastPage?.next_cursor || undefined,
  });

  const items = useMemo(
    () => (query.data?.pages ?? []).flatMap((page) => page?.items ?? []),
    [query.data],
  );

  // Track what has been seen this session, so "load more" never repeats it.
  const viewedIds = useRef(new Set());
  useEffect(() => {
    if (items.length > 0) viewedIds.current.add(items[items.length - 1].id);
  }, [items]);

  const scrollTo = useCallback((index) => {
    const node = slideRefs.current[index];
    if (node) node.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const next = useCallback(() => {
    if (activeIndex + 1 >= items.length) {
      if (query.hasNextPage) query.fetchNextPage();
      return;
    }
    scrollTo(activeIndex + 1);
  }, [activeIndex, items.length, query, scrollTo]);

  // Open a shared link at its own clip.
  useEffect(() => {
    if (deepLinked.current || !initialShortId || !items.length) return;
    const index = items.findIndex((item) => item.id === initialShortId);
    if (index < 0) return;
    deepLinked.current = true;
    setActiveIndex(index);
    slideRefs.current[index]?.scrollIntoView({ block: "start" });
  }, [items, initialShortId]);

  // Keyboard navigation, the same as the arrows.
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "ArrowDown" || event.key === "PageDown") {
        event.preventDefault();
        const target = Math.min(items.length - 1, activeIndex + 1);
        if (target !== activeIndex) scrollTo(target);
        else if (query.hasNextPage) query.fetchNextPage();
      }
      if (event.key === "ArrowUp" || event.key === "PageUp") {
        event.preventDefault();
        scrollTo(Math.max(0, activeIndex - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeIndex, items.length, query, scrollTo]);

  // A clip leaves the screen → it stops playing and can preload nothing.
  useEffect(() => {
    const node = containerRef.current;
    if (!node) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const index = Number(entry.target.getAttribute("data-index"));
          if (Number.isFinite(index)) setActiveIndex(index);
        }
      },
      { threshold: 0.6 },
    );
    for (const child of node.children) observer.observe(child);
    return () => observer.disconnect();
  }, [items.length]);

  const like = useMutation({
    mutationFn: ({ item }) =>
      shortsService.like({
        short_id: item.id,
        profile_id: activeProfile?.id,
        liked: !(overrides[item.id]?.liked ?? item.liked_by_me),
      }),
    onSuccess: (data, variables) => {
      setOverrides((current) => ({
        ...current,
        [variables.item.id]: { liked: data.liked, like_count: data.like_count },
      }));
      trackShort(variables.item.id, data.liked ? "like" : "unlike");
    },
  });

  const list = useMutation({
    mutationFn: ({ item }) =>
      shortsService.addToList({
        profile_id: activeProfile?.id,
        title_id: item.linked_title?.title_id ?? item.cta?.target_id ?? "",
      }),
    onSuccess: (data, variables) => {
      setOverrides((current) => ({
        ...current,
        [variables.item.id]: { ...(current[variables.item.id] ?? {}), in_my_list: data.in_list },
      }));
      queryClient.invalidateQueries({ queryKey: ["shorts-feed"] });
    },
  });

  const remind = useMutation({
    mutationFn: ({ item }) =>
      shortsService.remind({ profile_id: activeProfile?.id, title_id: item.linked_title.title_id }),
    onSuccess: (data) => {
      toast({
        title: data.is_set ? t("shorts.reminder_set") : t("shorts.reminder_cleared"),
      });
    },
  });

  const signedIn = !isLoadingAuth && isAuthenticated;

  const needsSignIn = () => {
    toast({ title: t("shorts.sign_in_first"), variant: "destructive" });
    navigate({ to: "/login" });
  };

  const onShare = async (short) => {
    const url = `${window.location.origin}/shorts/${short.id}`;
    trackShort(short.id, "share");
    try {
      if (navigator.share) {
        await navigator.share({ title: short.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast({ title: t("shorts.link_copied") });
    } catch {
      toast({ title: t("shorts.link_copy_failed"), variant: "destructive" });
    }
  };

  const onSeries = (name) =>
    navigate({ to: "/shorts", search: { series: String(name ?? "") } });

  const onPrimary = (short) => {
    if (short.short_type === "original") {
      const cta = short.cta ?? {};
      if (!cta.type || cta.type === "none") return;
      trackShort(short.id, "cta_click");
      if (cta.type === "plans") {
        trackShort(short.id, "plans_click");
        return navigate({ to: "/plans" });
      }
      if (!cta.slug) return;
      if (cta.type === "title") {
        trackShort(short.id, "full_title_click");
        return navigate({ to: "/title/$slug", params: { slug: cta.slug } });
      }
      if (cta.type === "collection") {
        return navigate({ to: "/collection/$slug", params: { slug: cta.slug } });
      }
      return navigate({ to: "/live/$slug", params: { slug: cta.slug } });
    }
    const linked = short.linked_title ?? {};
    if (linked.availability === "upcoming") {
      if (!signedIn) return needsSignIn();
      trackShort(short.id, "remind_click");
      return remind.mutate({ item: short });
    }
    if (linked.availability === "playable") {
      trackShort(short.id, "full_title_click");
      if (linked.type === "series" && !linked.episode_id) {
        return navigate({ to: "/title/$slug", params: { slug: linked.slug } });
      }
      return navigate({ to: "/watch/$videoRef", params: { videoRef: linked.title_id } });
    }
    return linked.slug ? navigate({ to: "/title/$slug", params: { slug: linked.slug } }) : undefined;
  };

  if (query.isLoading) {
    return (
      <div className="flex h-[100dvh] items-center justify-center bg-background">
        <Skeleton className="h-[70vh] w-[min(90vw,360px)] rounded-modal" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className="flex h-[100dvh] items-center justify-center px-6">
        <ErrorState
          className="w-full max-w-md"
          message={t("shorts.load_failed")}
          onRetry={() => query.refetch()}
        />
      </div>
    );
  }

  if (!items.length) {
    return (
      <div className="flex h-[100dvh] flex-col items-center justify-center gap-4 px-6">
        <EmptyState className="w-full max-w-md" title={t("shorts.empty_title")} message={t("shorts.empty_body")} />
        <Link to="/shorts" className="text-sm font-semibold text-brand hover:text-brand-hover">
          ← All Shorts
        </Link>
      </div>
    );
  }

  return (
    <div className="relative bg-background">
      <h1 className="sr-only">{t("nav.shorts")}</h1>

      {/* Floating Back to Shorts Grid button */}
      {/* On phones the 9:16 frame is full-width and its own controls sit top-start,
          so the back link moves to the top-end corner; from sm up it sits top-start. */}
      <div className="absolute end-3 top-3 z-30 sm:end-auto sm:start-5 sm:top-5">
        <Link
          to="/shorts"
          aria-label="All Shorts"
          className="glass inline-flex h-9 items-center gap-1.5 rounded-full border border-white/15 px-3 text-xs font-semibold text-white shadow-lg transition hover:border-brand/60 hover:text-brand sm:px-4"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          <span className="hidden sm:inline">All Shorts</span>
        </Link>
      </div>

      {initialSeries ? (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-center p-3 pt-16 sm:pt-5">
          <div className="glass pointer-events-auto flex items-center gap-3 rounded-full border border-white/15 px-4 py-1.5 text-[12px] text-ink shadow-lg">
            <span className="font-medium">{initialSeries}</span>
            <button
              type="button"
              onClick={() => navigate({ to: "/shorts", search: {} })}
              className="font-semibold text-brand"
            >
              {t("shorts.series_all")}
            </button>
          </div>
        </div>
      ) : null}

      <div
        ref={containerRef}
        className="no-scrollbar h-[100dvh] w-full snap-y snap-mandatory overflow-y-auto overscroll-contain"
      >
        {items.map((short, index) => {
          const override = overrides[short.id] ?? {};
          return (
            <div key={short.id} data-index={index} ref={(node) => (slideRefs.current[index] = node)}>
              <ShortSlide
                short={{ ...short, like_count: override.like_count ?? short.like_count }}
                active={index === activeIndex}
                near={index === activeIndex + 1}
                muted={muted}
                captionsOn={captionsOn}
                liked={override.liked ?? short.liked_by_me}
                inList={override.in_my_list ?? short.in_my_list}
                isKids={Boolean(short.is_kids)}
                onUnmute={() => {
                  sessionMuted = false;
                  setMuted(false);
                }}
                onToggleMute={() => {
                  sessionMuted = !muted;
                  setMuted(!muted);
                }}
                onToggleCaptions={() => setCaptionsOn((value) => !value)}
                onLike={() => (signedIn ? like.mutate({ item: short }) : needsSignIn())}
                onToggleList={() =>
                  signedIn ? list.mutate({ item: short }) : needsSignIn()
                }
                onShare={() => onShare(short)}
                onPrimary={() => onPrimary(short)}
                onSeries={
                  short.short_type === "original" && short.series_name ? onSeries : undefined
                }
                onSkip={() => {
                  flushShortEvents();
                  next();
                }}
              />
            </div>
          );
        })}
      </div>

      <div className="pointer-events-none absolute inset-y-0 end-4 hidden items-center sm:flex md:end-8">
        <div className="pointer-events-auto flex flex-col gap-3">
          <button
            type="button"
            aria-label={t("shorts.previous")}
            onClick={() => scrollTo(Math.max(0, activeIndex - 1))}
            disabled={activeIndex === 0}
            className="glass flex h-11 w-11 items-center justify-center rounded-full border border-white/15 text-ink shadow-lg transition hover:border-brand/60 hover:text-brand disabled:pointer-events-none disabled:opacity-30"
          >
            <ChevronUp className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={t("shorts.next")}
            onClick={next}
            className="glass flex h-11 w-11 items-center justify-center rounded-full border border-white/15 text-ink shadow-lg transition hover:border-brand/60 hover:text-brand"
          >
            <ChevronDown className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default ShortsFeedPage;