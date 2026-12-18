import { useEffect, useRef } from "react";
import { Link, useParams, useSearch } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { useMyAccount } from "@/hooks/useMyAccount";
import { billingService } from "@/services/billingService";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

/**
 * /checkout/:planPriceId/success. Razorpay payments are confirmed before the
 * page opens; Stripe sends the viewer back here with its session id, which the
 * server checks with Stripe before the ad-free period starts.
 */
export function CheckoutSuccessPage() {
  const { planPriceId } = useParams({ strict: false });
  const { provider, session_id: sessionId } = useSearch({ strict: false });
  const queryClient = useQueryClient();
  const account = useMyAccount();
  const asked = useRef(false);

  const confirm = useMutation({
    mutationFn: () => billingService.confirmCheckout({ provider: "stripe", session_id: sessionId }),
    onSuccess: () => queryClient.invalidateQueries(),
  });
  useEffect(() => {
    if (provider !== "stripe" || !sessionId || asked.current) return;
    asked.current = true;
    confirm.mutate();
  }, [provider, sessionId, confirm]);

  if (confirm.isPending) {
    return (
      <div className="page-x page-top mx-auto w-full max-w-xl pb-16 text-center">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-brand" aria-hidden="true" />
        <p className="mt-4 text-sm text-ink-muted">{t("billing.success.checking")}</p>
      </div>
    );
  }
  if (confirm.isError) {
    return (
      <div className="page-x page-top mx-auto w-full max-w-xl pb-16 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-danger/15 text-danger">
          <XCircle className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="mt-4 font-display text-d3 font-semibold text-ink">{t("billing.success.not_confirmed")}</h1>
        <p className="mt-2 text-sm text-ink-muted">{confirm.error?.message}</p>
        <p className="mt-2 text-sm text-ink-muted">{t("billing.success.not_confirmed_help")}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => confirm.mutate()}
            className="inline-flex h-11 items-center rounded-field bg-brand px-5 text-sm font-medium text-brand-on"
          >
            {t("billing.failed.retry")}
          </button>
          <Link to="/help/contact" className="inline-flex h-11 items-center rounded-field border border-line bg-surface-elevated px-5 text-sm text-ink">
            {t("billing.success.contact")}
          </Link>
        </div>
      </div>
    );
  }

  const until = confirm.data?.ad_free_until || account.data?.ad_free_until;

  return (
    <div className="page-x page-top mx-auto w-full max-w-xl pb-16 text-center">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success/15 text-success">
        <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
      </span>
      <h1 className="mt-4 font-display text-d3 font-semibold text-ink">{t("billing.success.title")}</h1>
      <p className="mt-2 text-sm text-ink-muted sm:text-base">
        {until
          ? t("billing.ad_free_until", { date: formatLocal(until, { dateStyle: "long", timeStyle: null }) })
          : t("billing.success.body")}
      </p>

      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to="/" className="inline-flex h-11 items-center rounded-field bg-brand px-5 text-sm font-medium text-brand-on">
          {t("billing.success.go_home")}
        </Link>
        <Link
          to="/plans"
          className="inline-flex h-11 items-center rounded-field border border-line bg-surface-elevated px-5 text-sm text-ink"
        >
          {t("pages.plans.title")}
        </Link>
      </div>
      <p className="sr-only">{planPriceId}</p>
    </div>
  );
}

export default CheckoutSuccessPage;
