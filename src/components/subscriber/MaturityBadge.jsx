import { MATURITY_LABELS } from "@/domain/enums";
import { cn } from "@/lib/utils";

/** Small outlined maturity rating chip (U, 7+, 13+, 16+, 18+). */
export function MaturityBadge({ rating, className }) {
  if (!rating) return null;
  const label = MATURITY_LABELS[rating] || String(rating).toUpperCase();
  return (
    <span
      aria-label={`${label}`}
      className={cn(
        "inline-flex h-5 min-w-[26px] items-center justify-center rounded-[3px] border border-white/35 px-1.5 text-[12px] font-medium leading-none text-ink",
        className,
      )}
    >
      {label}
    </span>
  );
}

export default MaturityBadge;