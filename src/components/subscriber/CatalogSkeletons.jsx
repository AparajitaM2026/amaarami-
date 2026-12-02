import { CARD_WIDTH } from "@/components/subscriber/ContentRow";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { cn } from "@/lib/utils";

/** Placeholder for one ContentRow: heading bar + a track of cards. */
export function RowSkeleton({ variant = "poster", count = 8, className }) {
  return (
    <div className={cn("space-y-3", className)} aria-hidden="true">
      <div className="page-x">
        <Skeleton className="h-5 w-44 rounded-full" />
      </div>
      <div className="page-x flex gap-2 overflow-hidden sm:gap-3">
        {Array.from({ length: count }).map((_, index) => (
          <div key={index} className={cn(CARD_WIDTH[variant], "shrink-0")}>
            <Skeleton
              className={cn("w-full rounded-card", variant === "poster" ? "aspect-[2/3]" : "aspect-video")}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Placeholder for TitleGrid — same columns, same aspect ratios. */
export function GridSkeleton({ landscape = false, count = 12, className }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        landscape
          ? "grid grid-cols-1 gap-x-4 gap-y-7 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
          : "grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6",
        className,
      )}
    >
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="space-y-2.5">
          <Skeleton className={cn("w-full rounded-card", landscape ? "aspect-video" : "aspect-[2/3]")} />
          {landscape ? <Skeleton className="h-3.5 w-2/3 rounded-full" /> : null}
        </div>
      ))}
    </div>
  );
}

/** Hero-sized placeholder with the title block where the real one sits. */
export function HeroSkeleton() {
  return (
    <div className="hero-frame relative w-full" aria-hidden="true">
      <Skeleton className="absolute inset-0 rounded-none" />
      <div className="scrim-bottom absolute inset-0" />
      <div className="page-x absolute inset-x-0 bottom-0 space-y-4 pb-10 sm:pb-14">
        <Skeleton className="h-4 w-24 rounded-full" />
        <Skeleton className="h-10 w-[min(420px,80%)] rounded-lg sm:h-14" />
        <Skeleton className="h-4 w-[min(520px,90%)] rounded-full" />
        <div className="flex gap-3 pt-2">
          <Skeleton className="h-11 w-32 rounded-full" />
          <Skeleton className="h-11 w-36 rounded-full" />
        </div>
      </div>
    </div>
  );
}
