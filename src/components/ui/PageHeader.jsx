import { cn } from "@/lib/utils";

/** Page title block: title, optional subtitle and an actions slot. */
export function PageHeader({ title, subtitle, actions, className }) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className="min-w-0">
        <h1 className="font-display text-d4 font-semibold text-ink md:text-d3">{title}</h1>
        {subtitle ? <p className="mt-1.5 text-sm text-ink-muted">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export default PageHeader;