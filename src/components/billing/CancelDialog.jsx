import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/DsButton";
import { Modal } from "@/components/ui/DsModal";
import { billingService } from "@/services/billingService";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

const REASONS = [
  { value: "too_expensive", labelKey: "billing.cancel.reason_price" },
  { value: "not_enough_content", labelKey: "billing.cancel.reason_content" },
  { value: "technical_problems", labelKey: "billing.cancel.reason_technical" },
  { value: "other", labelKey: "billing.cancel.reason_other" },
];

/** Two steps: the reason survey, then the confirmation showing the end date. */
export function CancelDialog({ open, onOpenChange, endsAt, onCancelled }) {
  const [step, setStep] = useState("reason");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const queryClient = useQueryClient();

  const cancel = useMutation({
    mutationFn: () => billingService.cancel(reason),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["me", "subscription"] });
      onCancelled?.();
      setStep("reason");
      onOpenChange(false);
    },
    onError: (failure) => setError(failure?.message ?? t("errors.unknown")),
  });

  const close = (next) => {
    if (!next) {
      setStep("reason");
      setError("");
    }
    onOpenChange(next);
  };

  return (
    <Modal
      open={open}
      onOpenChange={close}
      title={step === "reason" ? t("billing.cancel.title") : t("billing.cancel.confirm_title")}
      description={step === "reason" ? t("billing.cancel.subtitle") : undefined}
      footer={
        step === "reason" ? (
          <>
            <Button variant="ghost" size="sm" onClick={() => close(false)}>
              {t("billing.cancel.keep")}
            </Button>
            <Button variant="secondary" size="sm" disabled={!reason} onClick={() => setStep("confirm")}>
              {t("common.next")}
            </Button>
          </>
        ) : (
          <>
            <Button variant="ghost" size="sm" onClick={() => setStep("reason")}>
              {t("common.back")}
            </Button>
            <Button variant="danger" size="sm" loading={cancel.isPending} onClick={() => cancel.mutate()}>
              {t("billing.cancel.confirm")}
            </Button>
          </>
        )
      }
    >
      {error ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      ) : null}

      {step === "reason" ? (
        <div className="mt-4 space-y-2">
          {REASONS.map((option) => (
            <label
              key={option.value}
              className="flex cursor-pointer items-center gap-3 rounded-field border border-line px-3 py-2.5 text-sm text-ink-muted hover:text-ink"
            >
              <input
                type="radio"
                name="cancel-reason"
                value={option.value}
                checked={reason === option.value}
                onChange={() => setReason(option.value)}
                className="h-4 w-4"
              />
              {t(option.labelKey)}
            </label>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-sm text-ink-muted">
          {t("billing.cancel.confirm_body", {
            date: endsAt ? formatLocal(endsAt, { dateStyle: "long", timeStyle: null }) : "—",
          })}
        </p>
      )}
    </Modal>
  );
}

export default CancelDialog;