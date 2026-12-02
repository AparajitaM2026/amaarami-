import { TrendingDown, TrendingUp } from "lucide-react";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { cn } from "@/lib/utils";

/**
 * KPI tile: label, value, optional delta and an optional chart slot.
 * delta: { value: number, direction: "up" | "down", label?: string }
 */
export function KpiCard({ label, value, delta, loading = false, className, children }) {
  const isUp = delta?.direction === "up";
  const DeltaIcon = isUp ? TrendingUp : TrendingDown;
  return (
    <div className={cn("rounded-card border border-line bg-surface p-5", className)}>
      <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-ink-muted">{label}</p>
      {loading ? (
        <Skeleton className="mt-3 h-8 w-24" />
      ) : (
        <p className="mt-2 font-display text-d3 font-semibold text-ink">{value}</p>
      )}
      {delta ? (
        <p
          className={cn(
            "mt-2 inline-flex items-center gap-1 text-[12px] font-medium",
            isUp ? "text-success" : "text-danger",
          )}
        >
          <DeltaIcon className="h-3.5 w-3.5" aria-hidden="true" />
          {delta.label || `${isUp ? "+" : "−"}${Math.abs(delta.value)}%`}
        </p>
      ) : null}
      {children ? <div className="mt-4">{children}</div> : null}
    </div>
  );
}

export default KpiCard;