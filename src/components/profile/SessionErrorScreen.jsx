import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { t } from "@/i18n";

/**
 * Shown when the session could not be set up (account bootstrap or device
 * registration failed). It replaces the screen instead of redirecting, so a
 * failure can never bounce the visitor back to sign-in again and again.
 */
export function SessionErrorScreen({ error, onRetry, onSignOut }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4 py-16">
      <div
        role="alert"
        className="w-full max-w-md rounded-modal border border-line bg-surface p-6 text-center"
      >
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-danger/15 text-danger">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </span>
        <h1 className="mt-4 font-display text-[20px] font-semibold text-ink">
          {t("session.error_title")}
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          {error?.message || t("session.error_message")}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button variant="secondary" onClick={onRetry}>
            {t("common.retry")}
          </Button>
          <Button onClick={onSignOut}>{t("common.sign_out")}</Button>
        </div>
      </div>
    </div>
  );
}

export default SessionErrorScreen;