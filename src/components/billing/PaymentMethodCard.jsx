import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CreditCard } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { Modal } from "@/components/ui/DsModal";
import { DevBadge } from "@/components/ui/DsBadge";
import { useToast } from "@/components/ui/use-toast";
import { billingService } from "@/services/billingService";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/** The saved (simulated) method, with the setup screen behind "Update". */
export function PaymentMethodCard({ method }) {
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState("");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const options = useQuery({
    queryKey: ["billing", "methods"],
    queryFn: () => billingService.paymentMethods(),
    enabled: open,
  });

  const save = useMutation({
    mutationFn: () => billingService.setPaymentMethod(chosen),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["me", "subscription"] });
      toast({ title: t("billing.method_setup.done") });
      setOpen(false);
    },
  });

  return (
    <section className="rounded-card border border-line bg-surface p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[12px] uppercase tracking-[0.08em] text-ink-subtle">
            {t("billing.tab.payment_method")}
          </p>
          <p className="mt-1 flex items-center gap-2 text-sm text-ink">
            <CreditCard className="h-4 w-4 text-ink-subtle" aria-hidden="true" />
            {method
              ? `${method.brand || method.method_type}${method.last4 ? ` •••• ${method.last4}` : ""}`
              : t("billing.tab.no_method")}
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
          {t("billing.tab.update_method")}
        </Button>
      </div>

      <Modal
        open={open}
        onOpenChange={setOpen}
        title={t("billing.method_setup.title")}
        description={t("billing.method_setup.subtitle")}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button size="sm" loading={save.isPending} disabled={!chosen} onClick={() => save.mutate()}>
              {t("billing.method_setup.save")}
            </Button>
          </>
        }
      >
        <div className="mt-4 space-y-2">
          <DevBadge />
          {(options.data?.methods ?? []).map((option) => (
            <label
              key={option.method_type}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-field border px-3 py-2.5 text-sm",
                chosen === option.method_type
                  ? "border-brand/60 bg-brand/5 text-ink"
                  : "border-line text-ink-muted hover:text-ink",
              )}
            >
              <input
                type="radio"
                name="payment-method"
                value={option.method_type}
                checked={chosen === option.method_type}
                onChange={() => setChosen(option.method_type)}
                className="h-4 w-4"
              />
              {t(option.label_key)}
            </label>
          ))}
        </div>
      </Modal>
    </section>
  );
}

export default PaymentMethodCard;