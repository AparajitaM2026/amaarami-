import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const VARIANTS = {
  primary:
    "bg-brand text-brand-on border border-transparent hover:bg-brand-hover active:brightness-95",
  secondary:
    "bg-surface-elevated text-ink border border-line hover:bg-white/10 hover:border-white/25",
  ghost: "bg-transparent text-ink border border-transparent hover:bg-white/10",
  danger:
    "bg-danger text-white border border-transparent hover:brightness-110 active:brightness-95",
};

const SIZES = {
  sm: "h-9 px-3 text-sm gap-1.5",
  md: "h-11 px-5 text-sm gap-2",
  lg: "h-12 px-7 text-base gap-2.5",
};

const ICON_SIZES = {
  sm: "h-9 w-9",
  md: "h-11 w-11",
  lg: "h-12 w-12",
};

const BASE =
  "inline-flex select-none items-center justify-center rounded-field font-medium whitespace-nowrap transition-colors duration-150 ease-out disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0";

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  className,
  children,
  type = "button",
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(BASE, VARIANTS[variant], SIZES[size], className)}
      {...props}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : null}
      {children}
    </button>
  );
}

/** Square, icon-only button. `label` is required and becomes the aria-label. */
export function IconButton({
  label,
  variant = "ghost",
  size = "md",
  className,
  children,
  type = "button",
  ...props
}) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(BASE, VARIANTS[variant], ICON_SIZES[size], "rounded-field p-0", className)}
      {...props}
    >
      {children}
    </button>
  );
}

export default Button;