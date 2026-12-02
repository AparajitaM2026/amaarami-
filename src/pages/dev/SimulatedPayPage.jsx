import { useState } from "react";
import { Link, useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, Clock, XCircle } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { DevBadge } from "@/components/ui/DsBadge";
import { ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { useAuth } from "@/lib/AuthContext";
import { billingService } from "@/services/billingService";
import { formatMoney } from "@/domain/money";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/** /dev/pay/:checkoutId — the simulated hosted checkout. No card number field. */
export function SimulatedPayPage() {
  const { checkoutId } = useParams({ from: "/dev/pay/$checkoutId" });
  const { price, coupon } = useSearch({ from: "/dev/pay/$checkoutId" });
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isAuthenticated, isLoadingAuth } = useAuth();
  const [method, setMethod] = useState("card");
  const [error, setError] = useState("");

  const checkout = useQuery({
    queryKey: ["billing", "checkout", checkoutId, price],
    queryFn: () => billingService.checkout({ checkout_id: checkoutId, plan_price_id: price }),
    enabled: Boolean(isAuthenticated) && Boolean(price),
    retry: false,
  });

  const pay = useMutation({
    mutationFn: (outcome) =>
      billingService.simulateOutcome({
        checkout_id: checkoutId,
        plan_price_id: price,
        outcome,
        method_type: method,
        coupon_code: coupon ?? "",
      }),
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ["me", "subscription"] });
      await queryClient.invalidateQueries({ queryKey: ["billing", "history"] });
      await queryClient.invalidateQueries({ queryKey: ["billing", "plans"] });
      if (data.outcome === "succeed") {
        navigate({ to: "/checkout/$planPriceId/success", params: { planPriceId: price } });
      } else if (data.outcome === "fail") {
        navigate({ to: "/checkout/$planPriceId/failed", params: { planPriceId: price } });
      } else {
        navigate({ to: "/account/billing" });
      }
    },
    onError: (failure) => setError(failure?.message ?? t("errors.unknown")),
  });

  if (!isLoadingAuth && !isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="w-full max-w-md rounded-card border border-line bg-surface p-6 text-center">
          <p className="text-sm text-ink-muted">{t("billing.signed_out_note")}</p>
          <Link
            to="/login"
            search={{ returnTo: `/dev/pay/${checkoutId}?price=${price ?? ""}` }}
            className="mt-4 inline-flex h-11 items-center rounded-field bg-brand px-5 text-sm font-medium text-brand-on"
          >
            {t("auth.sign_in")}
          </Link>
        </div>
      </div>
    );
  }

  const data = checkout.data;

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-lg">
        <div className="mb-4 flex items-center justify-between gap-3">
          <DevBadge />
          <Link to="/plans" className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {t("common.back")}
          </Link>
        </div>

        <div className="rounded-card border border-line bg-surface p-6">
          <h1 className="font-display text-[22px] font-semibold text-ink">{t("billing.pay.title")}</h1>
          <p className="mt-1 text-sm text-ink-muted">{t("billing.pay.subtitle")}</p>

          {checkout.isPending ? (
            <Skeleton className="mt-6 h-64 w-full rounded-card" />
          ) : checkout.isError ? (
            <div className="mt-4">
              <ErrorState message={checkout.error?.message} onRetry={checkout.refetch} />
            </div>
          ) : (
            <>
              <dl className="mt-5 space-y-3 rounded-field border border-line bg-surface-elevated p-4 text-sm">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-ink-muted">{t("billing.checkout.plan")}</dt>
                  <dd className="text-ink">{data?.plan_name}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-ink-muted">{t("billing.pay.billing_company")}</dt>
                  <dd className="text-end text-ink">{data?.billing_company?.legal_name ?? "—"}</dd>
                </div>
                <div className="flex items-center justify-between gap-4 border-t border-line pt-3">
                  <dt className="font-medium text-ink">{t("billing.pay.amount")}</dt>
                  <dd className="font-display text-[20px] font-semibold text-ink">
                    {data?.trial
                      ? t("billing.checkout.free_today")
                      : formatMoney(data?.amount_minor ?? 0, data?.currency ?? "USD")}
                  </dd>
                </div>
              </dl>

              <fieldset className="mt-5">
                <legend className="text-sm font-medium text-ink">{t("billing.pay.method")}</legend>
                <div className="mt-2 space-y-2">
                  {(data?.methods ?? []).map((option) => (
                    <label
                      key={option.method_type}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-field border px-3 py-2.5 text-sm",
                        method === option.method_type
                          ? "border-brand/60 bg-brand/5 text-ink"
                          : "border-line text-ink-muted hover:text-ink",
                      )}
                    >
                      <input
                        type="radio"
                        name="method"
                        value={option.method_type}
                        checked={method === option.method_type}
                        onChange={() => setMethod(option.method_type)}
                        className="h-4 w-4"
                      />
                      {t(option.label_key)}
                    </label>
                  ))}
                </div>
              </fieldset>

              <p className="mt-3 text-[12px] text-ink-subtle">{t("billing.pay.no_card")}</p>

              {error ? (
                <p role="alert" className="mt-3 text-sm text-danger">
                  {error}
                </p>
              ) : null}

              <div className="mt-5 space-y-2">
                <Button
                  className="w-full"
                  loading={pay.isPending && pay.variables === "succeed"}
                  disabled={pay.isPending}
                  onClick={() => {
                    setError("");
                    pay.mutate("succeed");
                  }}
                  aria-label={t("billing.pay.pay_success")}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  {t("billing.pay.pay_success")}
                </Button>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="secondary"
                    loading={pay.isPending && pay.variables === "fail"}
                    disabled={pay.isPending}
                    onClick={() => {
                      setError("");
                      pay.mutate("fail");
                    }}
                  >
                    <XCircle className="h-4 w-4" aria-hidden="true" />
                    {t("billing.pay.pay_fail")}
                  </Button>
                  <Button
                    variant="ghost"
                    loading={pay.isPending && pay.variables === "pending"}
                    disabled={pay.isPending}
                    onClick={() => {
                      setError("");
                      pay.mutate("pending");
                    }}
                  >
                    <Clock className="h-4 w-4" aria-hidden="true" />
                    {t("billing.pay.leave_pending")}
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default SimulatedPayPage;