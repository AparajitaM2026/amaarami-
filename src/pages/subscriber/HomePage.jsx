import { useNavigate } from "@tanstack/react-router";
import { HeroBanner } from "@/components/subscriber/HeroBanner";
import { HomeRows } from "@/components/subscriber/HomeRows";
import { HeroSkeleton, RowSkeleton } from "@/components/subscriber/CatalogSkeletons";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { useCatalogHome } from "@/hooks/useCatalogHome";
import { useDiscoveryContext } from "@/hooks/useDiscoveryContext";
import { useWatchlist } from "@/hooks/useEngagement";
import { t } from "@/i18n";

/** The subscriber home page: real banners and the rows staff configured. */
export function HomePage() {
  const navigate = useNavigate();
  const query = useCatalogHome();
  const { profileId, country } = useDiscoveryContext();
  const watchlist = useWatchlist(profileId, country);
  const data = query.data;

  if (query.isPending) {
    return (
      <div className="pb-16">
        <HeroSkeleton />
        <div className="mt-8 space-y-10 sm:mt-10 sm:space-y-12">
          <RowSkeleton />
          <RowSkeleton />
        </div>
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className="page-x page-top pb-16">
        <ErrorState message={query.error?.message} onRetry={query.refetch} />
      </div>
    );
  }

  if (!data || data.is_empty) {
    return (
      <div className="page-x page-top pb-16">
        <EmptyState title={t("discovery.home_empty")} />
      </div>
    );
  }

  const rawBanners = Array.isArray(data?.banners) ? data.banners : [];
  const slides = rawBanners
    .map((banner) => ({
      id: banner.id,
      titleId: banner.title_id,
      title: banner.headline || banner.title,
      synopsis: banner.subheadline,
      maturity: banner.maturity_code,
      imageUrl: banner.image_url || banner.mobile_image_url,
      slug: banner.slug,
      videoUrl: banner.videoUrl || banner.video_url || "",
      videoBars: banner.video_bars ?? 0,
      logoUrl: banner.logoUrl || banner.logo_url || "",
    }))
    .filter((slide) => slide.title || slide.imageUrl);

  const openTitle = (slide) => navigate({ to: "/title/$slug", params: { slug: slide.slug } });

  return (
    <div className="pb-16">
      {slides.length ? (
        <HeroBanner
          slides={slides}
          onPlay={openTitle}
          inMyList={watchlist.inList}
          onToggleList={(titleId) => watchlist.mutation.mutate(titleId)}
        />
      ) : null}

      {/* Rows start below the hero so the hero's text and buttons stay clear. */}
      <div className={slides.length ? "relative z-10 mt-6 sm:mt-8" : "relative z-10 page-top"}>
        <HomeRows rows={data.rows} />
      </div>
    </div>
  );
}

export default HomePage;