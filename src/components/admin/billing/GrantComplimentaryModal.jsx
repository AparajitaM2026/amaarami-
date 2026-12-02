import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/DsButton";
import { Modal } from "@/components/ui/DsModal";
import { Input, Select } from "@/components/ui/DsFields";
import { useToast } from "@/components/ui/use-toast";
import { useAdminPlans, ADMIN_SUBS_KEY } from "@/hooks/useMonetisationAdmin";
import { monetisationService } from "@/services/monetisationService";
import { t } from "@/i18n";

/** Give an account a plan with no charge — also how staff give themselves access. */
export function GrantComplimentaryModal({ open, onOpenChange }) {
  const plans = useAdminPlans();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [form, setForm] = useState({ email: "", plan_id: "", days: "30" });
  const [error, setError] = useState("");

  const grant = useMutation({
    mutationFn: () =>
      monetisationService.grantComplimentary({
        email: form.email.trim(),
        plan_id: form.plan_id,
        days: Number(form.days),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ADMIN_SUBS_KEY });
      await queryClient.invalidateQueries({ queryKey: ["me", "subscription"] });
      toast({ title: t("monetisation.grant_done") });
      setForm({ email: "", plan_id: "", days: "30" });
      onOpenChange(false);
    },
    onError: (failure) => setError(failure?.message ?? t("errors.unknown")),
  });

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t("monetisation.grant_title")}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button
            size="sm"
            loading={grant.isPending}
            disabled={!form.email || !form.plan_id}
            onClick={() => {
              setError("");
              grant.mutate();
            }}
          >
            {t("monetisation.grant")}
          </Button>
        </>
      }
    >
      <div className="mt-4 space-y-3">
        <label className="block text-sm text-ink-muted">
          {t("monetisation.grant_email")}
          <Input
            type="email"
            value={form.email}
            onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
            className="mt-1"
          />
        </label>
        <label className="block text-sm text-ink-muted">
          {t("monetisation.grant_plan")}
          <Select
            className="mt-1"
            value={form.plan_id}
            onValueChange={(value) => setForm((current) => ({ ...current, plan_id: value }))}
            options={(plans.data?.plans ?? []).map((plan) => ({ value: plan.id, label: plan.name }))}
          />
        </label>
        <label className="block text-sm text-ink-muted">
          {t("monetisation.grant_days")}
          <Input
            type="number"
            min={1}
            value={form.days}
            onChange={(event) => setForm((current) => ({ ...current, days: event.target.value }))}
            className="mt-1 w-28"
          />
        </label>
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

export default GrantComplimentaryModal;