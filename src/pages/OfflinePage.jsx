import { Link } from "@tanstack/react-router";
import { WifiOff } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { brand } from "@/config/brand";
import { t } from "@/i18n";

/** What a navigation gets when there is no connection and nothing cached. */
export function OfflinePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <span className="mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-white/5 text-ink-muted">
        <WifiOff className="h-6 w-6" aria-hidden="true" />
      </span>
      <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.22em] text-ink-subtle">
        {brand.wordmark}
      </p>
      <h1 className="font-display text-d3 font-semibold text-ink">{t("offline.title")}</h1>
      <p className="mt-2 max-w-sm text-sm text-ink-muted">{t("offline.body")}</p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        <Button onClick={() => window.location.reload()}>{t("offline.retry")}</Button>
        <Link
          to="/"
          className="inline-flex h-11 items-center justify-center rounded-field border border-line bg-surface-elevated px-5 text-sm font-medium text-ink transition-colors duration-150 hover:bg-white/10"
        >
          {t("offline.home")}
        </Link>
      </div>
    </main>
  );
}

export default OfflinePage;