import { cn } from "@/lib/utils";
import { t } from "@/i18n";

const VARIANTS = {
  neutral: "bg-white/10 text-ink border-white/15",
  success: "bg-success/15 text-success border-success/30",
  warning: "bg-warning/15 text-warning border-warning/30",
  danger: "bg-danger/15 text-danger border-danger/30",
  info: "bg-info/15 text-info border-info/30",
};

export function Badge({ variant = "neutral", className, children, ...props }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[12px] font-medium leading-5",
        VARIANTS[variant],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}

/** Magenta pill that marks every simulated screen or action. */
export function DevBadge({ className }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-dev px-2.5 py-1 text-[12px] font-semibold uppercase tracking-[0.08em] text-brand-on",
        className,
      )}
    >
      {t("common.dev_simulated")}
    </span>
  );
}

export default Badge;