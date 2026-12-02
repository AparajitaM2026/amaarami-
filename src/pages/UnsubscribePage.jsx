import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, XCircle } from "lucide-react";
import { notificationService } from "@/services/notificationService";
import { Spinner } from "@/components/ui/DsSkeleton";
import { brand } from "@/config/brand";
import { t } from "@/i18n";

/** /unsubscribe?token=… — signed link, no sign-in needed. */
export function UnsubscribePage({ token }) {
  const [state, setState] = useState({ status: token ? "working" : "missing", email: "", message: "" });

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    notificationService
      .applyUnsubscribe(token)
      .then((data) => {
        if (!cancelled) setState({ status: "done", email: data?.email ?? "", message: "" });
      })
      .catch((error) => {
        if (!cancelled) setState({ status: "error", email: "", message: error?.message ?? "" });
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-16">
      <div className="w-full max-w-md rounded-card border border-line bg-surface p-6 text-center">
        <Link to="/" className="font-display text-[13px] font-bold uppercase tracking-[0.22em] text-ink">
          {brand.wordmark}
        </Link>
        <div className="mt-6">
          {state.status === "working" ? (
            <p className="flex items-center justify-center gap-2 text-sm text-ink-muted">
              <Spinner size={18} /> {t("unsubscribe.working")}
            </p>
          ) : state.status === "done" ? (
            <>
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success/15 text-success">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <h1 className="mt-3 font-display text-[20px] font-semibold text-ink">{t("unsubscribe.done_title")}</h1>
              <p className="mt-1 text-sm text-ink-muted">
                {t("unsubscribe.done_body", { email: state.email })}
              </p>
              <p className="mt-2 text-[12px] text-ink-subtle">{t("unsubscribe.done_note")}</p>
            </>
          ) : (
            <>
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-danger/15 text-danger">
                <XCircle className="h-5 w-5" aria-hidden="true" />
              </span>
              <h1 className="mt-3 font-display text-[20px] font-semibold text-ink">{t("unsubscribe.invalid_title")}</h1>
              <p className="mt-1 text-sm text-ink-muted">{state.message || t("unsubscribe.invalid_body")}</p>
            </>
          )}
        </div>
        <Link
          to="/account/notifications"
          className="mt-6 inline-flex h-9 items-center rounded-field border border-line bg-surface-elevated px-3 text-sm font-medium text-ink hover:border-white/25"
        >
          {t("unsubscribe.manage")}
        </Link>
      </div>
    </div>
  );
}

export default UnsubscribePage;