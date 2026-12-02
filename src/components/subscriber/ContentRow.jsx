import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/**
 * Card width is a share of the row width, so the visible count holds at every
 * breakpoint and the partial card signals more content.
 * Poster: 3.3 mobile · 4.5 tablet · 6.5 desktop · 7.5 wide.
 * Landscape: 1.3 · 2.5 · 3.5 · 4.5.
 */
export const CARD_WIDTH = {
  poster:
    "w-[calc(30.303%_-_8px)] sm:w-[calc(22.222%_-_12px)] md:w-[calc(15.385%_-_12px)] lg:w-[calc(13.333%_-_12px)]",
  landscape:
    "w-[calc(76.923%_-_8px)] sm:w-[calc(40%_-_12px)] md:w-[calc(28.571%_-_12px)] lg:w-[calc(22.222%_-_12px)]",
  // Ranked card: the poster takes 60% of the slot, the numeral the rest.
  top10:
    "w-[calc(50%_-_8px)] sm:w-[calc(36%_-_12px)] md:w-[calc(25%_-_12px)] lg:w-[calc(21.5%_-_12px)]",
};

const ARROW_CLASS =
  "group/arrow absolute inset-y-0 z-20 hidden w-11 items-center justify-center text-ink opacity-0 transition-opacity duration-250 ease-out group-hover/row:opacity-100 focus-visible:opacity-100 md:flex md:w-14";

const ARROW_KNOB =
  "glass flex h-10 w-10 items-center justify-center rounded-full border border-white/15 shadow-[0_8px_24px_rgba(0,0,0,0.55)] transition-all duration-150 ease-out group-hover/arrow:scale-110 group-hover/arrow:border-brand/70 group-hover/arrow:text-brand";

/**
 * Heading + "See all" + a horizontally scrolling, snapping card track with
 * full-height edge arrows that appear on row hover.
 */
export function ContentRow({
  title,
  seeAllTo,
  variant = "poster",
  loading = false,
  className,
  children,
}) {
  const trackRef = useRef(null);
  const headingId = useId();
  const [edges, setEdges] = useState({ start: true, end: false });

  const measure = useCallback(() => {
    const node = trackRef.current;
    if (!node) return;
    const max = node.scrollWidth - node.clientWidth;
    setEdges({ start: node.scrollLeft <= 4, end: node.scrollLeft >= max - 4 });
  }, []);

  useEffect(() => {
    measure();
    const node = trackRef.current;
    if (!node) return undefined;
    node.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      node.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [measure, loading]);

  const page = (direction) => {
    const node = trackRef.current;
    if (!node) return;
    node.scrollBy({ left: direction * node.clientWidth * 0.85, behavior: "smooth" });
  };

  const onKeyDown = (event) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      page(1);
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      page(-1);
    }
  };

  return (
    <section className={cn("group/row", className)} aria-labelledby={headingId}>
      <div className="page-x mb-3 flex items-end justify-between gap-3 sm:mb-4">
        <h2
          id={headingId}
          className="flex min-w-0 items-center gap-2.5 font-display text-[17px] font-semibold tracking-[-0.01em] text-ink sm:text-[20px]"
        >
          <span aria-hidden="true" className="h-[0.95em] w-1 shrink-0 rounded-full bg-brand" />
          <span className="truncate">{title}</span>
        </h2>
        {seeAllTo ? (
          <Link
            to={seeAllTo}
            className="group/see inline-flex shrink-0 items-center gap-0.5 text-[13px] font-medium text-ink-muted transition-colors duration-150 hover:text-brand"
          >
            {t("common.see_all")}
            <ChevronRight
              className="h-4 w-4 transition-transform duration-150 group-hover/see:translate-x-0.5 rtl:rotate-180 rtl:group-hover/see:-translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        ) : null}
      </div>

      <div className="relative">
        <div
          ref={trackRef}
          tabIndex={0}
          onKeyDown={onKeyDown}
          role="group"
          aria-label={title}
          className="page-x no-scrollbar snap-track row-track flex gap-2 overflow-x-auto focus-visible:outline-offset-[-2px] sm:gap-3 [&>*]:snap-item"
        >
          {loading
            ? Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className={cn(CARD_WIDTH[variant], "shrink-0 snap-item")}>
                  <Skeleton
                    className={cn("w-full", variant === "poster" ? "aspect-[2/3]" : "aspect-video")}
                  />
                </div>
              ))
            : children}
        </div>

        {!edges.start ? (
          <button
            type="button"
            onClick={() => page(-1)}
            aria-label={t("common.previous")}
            className={cn(
              ARROW_CLASS,
              "start-0 bg-gradient-to-r from-background/90 via-background/50 to-background/0 rtl:bg-gradient-to-l",
            )}
          >
            <span className={ARROW_KNOB}>
              <ChevronLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
            </span>
          </button>
        ) : null}

        {!edges.end ? (
          <button
            type="button"
            onClick={() => page(1)}
            aria-label={t("common.next")}
            className={cn(
              ARROW_CLASS,
              "end-0 bg-gradient-to-l from-background/90 via-background/50 to-background/0 rtl:bg-gradient-to-r",
            )}
          >
            <span className={ARROW_KNOB}>
              <ChevronRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
            </span>
          </button>
        ) : null}
      </div>
    </section>
  );
}

export default ContentRow;