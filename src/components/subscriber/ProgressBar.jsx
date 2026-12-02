import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/** Thin progress bar used on cards and rows. Value is 0–100. */
export function ProgressBar({ value = 0, className, barClassName, label }) {
  const clamped = Math.min(100, Math.max(0, Number(value) || 0));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      aria-label={label || t("common.progress", { percent: Math.round(clamped) })}
      className={cn("h-1 w-full overflow-hidden rounded-full bg-white/25", className)}
    >
      <div
        className={cn("h-full rounded-full bg-brand transition-[width] duration-250 ease-out", barClassName)}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export default ProgressBar;