import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { Modal } from "@/components/ui/DsModal";
import { billingService } from "@/services/billingService";
import { formatLocal } from "@/domain/dates";
import { formatMoney } from "@/domain/money";
import { t } from "@/i18n";

function priceFor(plan, period) {
  return (
    plan.prices.find((row) => row.period === period && row.is_active) ??
    plan.prices.find((row) => row.period === "monthly") ??
    plan.prices[0] ??
    null
  );
}

/** Change plan: upgrade charges a prorated amount now; downgrade is scheduled. */
export function ChangePlanDialog({ open, onOpenChange, plans, currentPlanId, period, onChanged }) {
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");
  const queryClient = useQueryClient();

  const ask = useMutation({
    mutationFn: (plan_price_id) => billingService.changePlan({ plan_price_id, confirm: false }),
    onSuccess: (data, planPriceId) => setPreview({ ...data, priceId: planPriceId }),
    onError: (failure) => setError(failure?.message ?? t("errors.unknown")),
  });

  const confirm = useMutation({
    mutationFn: () => billingService.changePlan({ plan_price_id: preview.priceId, confirm: true }),
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ["me", "subscription"] });
      await queryClient.invalidateQueries({ queryKey: ["billing"] });
      onChanged?.(data);
      setPreview(null);
      onOpenChange(false);
    },
    onError: (failure) => setError(failure?.message ?? t("errors.unknown")),
  });

  const close = (next) => {
    if (!next) {
      setPreview(null);
      setError("");
    }
    onOpenChange(next);
  };

  return (
    <Modal
      open={open}
      onOpenChange={close}
      title={t("billing.change.title")}
      description={t("billing.change.subtitle")}
      size="lg"
      footer={
        preview ? (
          <>
            <Button variant="ghost" size="sm" onClick={() => setPreview(null)}>
              {t("common.back")}
            </Button>
            <Button size="sm" loading={confirm.isPending} onClick={() => confirm.mutate()}>
              {preview.mode === "upgrade"
                ? t("billing.change.confirm_upgrade", {
                    amount: formatMoney(preview.preview.amount_minor, preview.preview.currency),
                  })
                : t("billing.change.downgrade")}
            </Button>
          </>
        ) : null
      }
    >
      {error ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      ) : null}

      {!preview ? (
        <div className="mt-4 space-y-2">
          {plans.map((plan) => {
            const price = priceFor(plan, period);
            if (!price) return null;
            const isCurrent = plan.id === currentPlanId;
            return (
              <div
                key={plan.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-field border border-line px-3 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-ink">{plan.name}</p>
                  <p className="text-[12px] text-ink-muted">
                    {formatMoney(price.amount_minor, price.currency)} ·{" "}
                    {t("billing.screens", { count: plan.max_streams })}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant={isCurrent ? "ghost" : "secondary"}
                  disabled={isCurrent || ask.isPending}
                  onClick={() => {
                    setError("");
                    ask.mutate(price.id);
                  }}
                >
                  {isCurrent ? t("billing.current_plan") : t("billing.choose_plan")}
                  {!isCurrent ? <ArrowUpRight className="h-4 w-4" aria-hidden="true" /> : null}
                </Button>
              </div>
            );
          })}
        </div>
      ) : (        <div className="mt-4 rounded-field border border-line bg-surface-elevated p-4 text-sm">
          {preview.mode === "upgrade" ? (
            <p className="text-ink">
              {t("billing.change.proration", {
                amount: formatMoney(preview.preview.amount_minor, preview.preview.currency),
              })}
            </p>
          ) : (
            <p className="text-ink">
              {t("billing.change.scheduled", {
                date: formatLocal(preview.preview.effective_at, {
                  dateStyle: "long",
                  timeStyle: null,
                }),
              })}
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}

export default ChangePlanDialog;