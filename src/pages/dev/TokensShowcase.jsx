import { COLOR_TOKENS, TYPE_SCALE } from "@/pages/dev/sampleData";
import { brand } from "@/config/brand";
import { t } from "@/i18n";

export function TokensShowcase() {
  return (
    <div className="space-y-10">
      <section>
        <h2 className="font-display text-[20px] font-semibold text-ink">{t("ds.colors")}</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {COLOR_TOKENS.map((token) => (
            <div key={token.name} className="rounded-card border border-line bg-surface p-3">
              <div
                className="h-14 w-full rounded-sm border border-white/10"
                style={{ backgroundColor: token.value }}
              />
              <p className="mt-2.5 font-mono text-[12px] text-ink">--color-{token.name}</p>
              <p className="font-mono text-[12px] text-ink-muted">{token.value}</p>
              <p className="mt-1 text-[11px] leading-snug text-ink-subtle">{token.usage}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-display text-[20px] font-semibold text-ink">{t("ds.typography")}</h2>
        <div className="mt-4 divide-y divide-line rounded-card border border-line bg-surface">
          {TYPE_SCALE.map((row) => (
            <div
              key={row.size}
              className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-baseline sm:gap-6"
            >
              <span className="w-16 shrink-0 font-mono text-[12px] text-ink-subtle">
                {row.size}px
              </span>
              <span className="w-24 shrink-0 text-[12px] text-ink-muted">{row.note}</span>
              <span className={`${row.className} font-display font-semibold text-ink`}>
                {brand.wordmark}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-display text-[20px] font-semibold text-ink">Spacing & radius</h2>
        <div className="mt-4 flex flex-wrap items-end gap-4 rounded-card border border-line bg-surface p-5">
          {[4, 8, 12, 16, 24, 32, 48, 64].map((size) => (
            <div key={size} className="text-center">
              <div
                className="rounded-sm bg-brand/70"
                style={{ width: size, height: size }}
                aria-hidden="true"
              />
              <p className="mt-1.5 font-mono text-[11px] text-ink-subtle">{size}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          {[
            { label: "card · 4", className: "rounded-card" },
            { label: "field · 8", className: "rounded-field" },
            { label: "modal · 12", className: "rounded-modal" },
            { label: "pill", className: "rounded-full" },
          ].map((shape) => (
            <div key={shape.label} className="text-center">
              <div
                className={`h-14 w-24 border border-line bg-surface-elevated ${shape.className}`}
                aria-hidden="true"
              />
              <p className="mt-1.5 font-mono text-[11px] text-ink-subtle">{shape.label}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default TokensShowcase;