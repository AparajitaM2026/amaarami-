import { cn } from "@/lib/utils";
import { t } from "@/i18n";

const CELL = "px-3 py-2 font-mono text-[12px] break-all";
const HEAD = "text-[12px] font-medium uppercase tracking-[0.06em] text-ink-muted";

/** Before / after side by side; rows whose value differs are highlighted. */
export function JsonDiff({ before, after }) {
  const left = before ?? {};
  const right = after ?? {};
  const keys = [...new Set([...Object.keys(left), ...Object.keys(right)])].sort();

  return (
    <div className="overflow-hidden rounded-card border border-line">
      <div className="grid grid-cols-2 border-b border-line bg-white/[0.03]">
        <div className={cn(CELL, HEAD)}>{t("admin.audit_page.before")}</div>
        <div className={cn(CELL, HEAD, "border-s border-line")}>{t("admin.audit_page.after")}</div>
      </div>

      {keys.length === 0 ? (
        <p className="px-3 py-4 text-sm text-ink-muted">{t("admin.audit_page.no_changes")}</p>
      ) : null}

      {keys.map((key) => {
        const beforeValue = JSON.stringify(left[key]);
        const afterValue = JSON.stringify(right[key]);
        const changed = beforeValue !== afterValue;
        return (
          <div key={key} className="grid grid-cols-2 border-b border-line/60 last:border-0">
            <div className={cn(CELL, changed && "bg-warning/10")}>
              <span className="block text-[11px] uppercase text-ink-subtle">{key}</span>
              {beforeValue ?? "—"}
            </div>
            <div className={cn(CELL, "border-s border-line", changed && "bg-warning/10")}>
              <span className="block text-[11px] uppercase text-ink-subtle">{key}</span>
              {afterValue ?? "—"}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default JsonDiff;