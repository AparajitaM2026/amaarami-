import { Clapperboard, Film } from "lucide-react";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

const TYPES = [
  { value: "clip", icon: Film, labelKey: "admin.shorts.type_clip" },
  { value: "original", icon: Clapperboard, labelKey: "admin.shorts.type_original" },
];

/** Clip from a catalogue title, or a standalone original. */
export function ShortTypeSelector({ value = "clip", onChange, disabled }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {TYPES.map((type) => {
        const Icon = type.icon;
        const active = (value ?? "clip") === type.value;
        return (
          <button
            key={type.value}
            type="button"
            disabled={disabled}
            aria-pressed={active}
            onClick={() => onChange(type.value)}
            className={cn(
              "flex items-start gap-3 rounded-card border px-3 py-3 text-start transition-colors",
              active
                ? "border-brand bg-brand/10"
                : "border-line bg-surface hover:border-white/25",
              disabled && "cursor-not-allowed opacity-60",
            )}
          >
            <Icon className={cn("mt-0.5 h-4 w-4", active ? "text-brand" : "text-ink-muted")} aria-hidden="true" />
            <span className="space-y-0.5">
              <span className="block text-[13px] font-medium text-ink">{t(type.labelKey)}</span>
              <span className="block text-[12px] text-ink-subtle">
                {t(`${type.labelKey}_hint`)}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default ShortTypeSelector;