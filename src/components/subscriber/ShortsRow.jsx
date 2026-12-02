import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Play } from "lucide-react";
import { ContentRow } from "@/components/subscriber/ContentRow";
import { Image } from "@/components/ui/image";
import { useActiveProfile } from "@/components/profile/ActiveProfileContext";
import { shortsService } from "@/services/shortsService";
import { t } from "@/i18n";

/** One vertical clip poster in the home row. */
function ShortCard({ short }) {
  return (
    <Link
      to="/shorts/$shortId"
      params={{ shortId: short.id }}
      className="group relative block w-[124px] shrink-0 overflow-hidden rounded-card border border-line bg-surface sm:w-[150px]"
      aria-label={short.title}
    >
      <div className="relative aspect-[9/16] w-full">
        <Image
          src={short.poster_image || short.thumbnail_url}
          alt=""
          fittingType="fill"
          className="h-full w-full transition-transform duration-250 ease-out group-hover:scale-[1.03]"
        />
        <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
        <span className="absolute bottom-2 start-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white">
          <Play className="ms-0.5 h-3.5 w-3.5 fill-current" aria-hidden="true" />
        </span>
        <span className="absolute bottom-2 end-2 keep-ltr rounded bg-black/60 px-1.5 py-0.5 text-[11px] font-medium text-white">
          {Math.round(short.duration_sec)}s
        </span>
      </div>
      <p className="clamp-2 px-2 py-2 text-[12px] font-medium text-ink">{short.title}</p>
    </Link>
  );
}

/** The home page "Shorts" row: a strip of vertical clip cards. */
export function ShortsRow({ rowId, title, maxItems = 12 }) {
  const { activeProfile, isLoading } = useActiveProfile();
  const query = useQuery({
    queryKey: ["shorts-row", activeProfile?.id ?? "guest", rowId],
    enabled: !isLoading,
    queryFn: () => shortsService.feed({ page_size: Math.min(20, maxItems), profile_id: activeProfile?.id }),
  });

  const items = query.data?.items ?? [];
  if (query.isLoading || (!items.length && !query.isError)) return null;

  return (
    <ContentRow title={title} seeAllTo="/shorts">
      {items.map((short) => (
        <ShortCard key={short.id} short={short} />
      ))}
    </ContentRow>
  );
}

export default ShortsRow;