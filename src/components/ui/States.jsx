import { AlertTriangle, Inbox } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/** Empty state: icon, title, message and an optional action. */
export function EmptyState({
  icon: Icon = Inbox,
  title = t("common.empty_title"),
  message,
  action,
  className,
}) {
  return (
    <div
      className={cn(
        "flex animate-fade-in flex-col items-center justify-center gap-3 rounded-modal border border-white/[0.07] bg-[radial-gradient(120%_100%_at_50%_0%,rgba(255,255,255,0.04),transparent_70%)] px-6 py-16 text-center",
        className,
      )}
    >
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand/10 text-brand ring-1 ring-brand/25">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>
      <h3 className="font-display text-[18px] font-semibold text-ink">{title}</h3>
      {message ? <p className="max-w-md text-sm text-ink-muted">{message}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

/** Error state: message plus a Retry button calling onRetry. */
export function ErrorState({
  title = t("common.error_title"),
  message = t("common.error_message"),
  onRetry,
  className,
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex animate-fade-in flex-col items-center justify-center gap-3 rounded-modal border border-danger/25 bg-[radial-gradient(120%_100%_at_50%_0%,rgba(239,68,68,0.08),transparent_70%)] px-6 py-14 text-center",
        className,
      )}
    >
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-danger/15 text-danger ring-1 ring-danger/30">
        <AlertTriangle className="h-6 w-6" aria-hidden="true" />
      </span>
      <h3 className="font-display text-[18px] font-semibold text-ink">{title}</h3>
      <p className="max-w-md text-sm text-ink-muted">{message}</p>
      {onRetry ? (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-2 rounded-full px-5">
          {t("common.retry")}
        </Button>
      ) : null}
    </div>
  );
}