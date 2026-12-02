import { PosterCard } from "@/components/subscriber/PosterCard";
import { cn } from "@/lib/utils";

/**
 * A ranked poster for a staff-curated Top 10 row: an outlined numeral sits
 * behind the start edge of the poster. The rank is the item's position in
 * the row, which staff order themselves — no computed or invented figure.
 * The numeral is SVG so it always matches the poster's height.
 */
export function Top10Card({ rank, className, ...posterProps }) {
  const label = String(rank);
  const wide = label.length > 1;

  return (
    <div className={cn("relative flex shrink-0 items-stretch", className)}>
      <svg
        aria-hidden="true"
        viewBox={wide ? "0 0 120 150" : "0 0 80 150"}
        preserveAspectRatio="xMaxYMax meet"
        className="pointer-events-none absolute inset-y-0 start-0 h-full w-[52%] select-none rtl:-scale-x-100"
      >
        <defs>
          <linearGradient id={`top10-stroke-${label}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(245,180,0,0.95)" />
            <stop offset="100%" stopColor="rgba(245,180,0,0.25)" />
          </linearGradient>
        </defs>
        <text
          x={wide ? 124 : 84}
          y="146"
          textAnchor="end"
          fontSize="168"
          fontWeight="900"
          letterSpacing={wide ? "-14" : "0"}
          fontFamily="var(--font-display)"
          fill="#0b0b0f"
          stroke={`url(#top10-stroke-${label})`}
          strokeWidth="3"
          paintOrder="stroke"
        >
          {label}
        </text>
      </svg>
      <PosterCard {...posterProps} className="relative z-[1] ms-auto w-[60%]" />
    </div>
  );
}

export default Top10Card;
