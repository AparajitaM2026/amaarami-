import { useEffect, useState } from "react";
import { Link, useSearch } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CreditCard } from "lucide-react";
import { SubscriptionCard } from "@/components/billing/SubscriptionCard";
import { PaymentMethodCard } from "@/components/billing/PaymentMethodCard";
import { ChangePlanDialog } from "@/components/billing/ChangePlanDialog";
import { CancelDialog } from "@/components/billing/CancelDialog";
import { BillingHistoryTable } from "@/components/billing/BillingHistoryTable";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { ErrorState } from "@/components/ui/States";
import { useBillingHistory, useMySubscription, usePlans } from "@/hooks/useBilling";
import { useToast } from "@/components/ui/use-toast";
import { billingService } from "@/services/billingService";
import { includedTaxLabel } from "@/domain/tax";
import { t } from "@/i18n";

/** /account/billing — plan, payment method, change/cancel and history. */
export function BillingTab() {
  const mine = useMySubscription();
  const history = useBillingHistory();
  const plans = usePlans();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [changeOpen, setChangeOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  // Checkout sends an account that already has a plan here with the Change plan
  // dialog open.
  const search = useSearch({ strict: false });
  useEffect(() => {
    if (Number(search?.change) === 1) setChangeOpen(true);
  }, [search?.change]);

  // Hooks stay above the early returns so their order never changes.
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["me", "subscription"] });
    await queryClient.invalidateQueries({ queryKey: ["billing"] });
  };

  const reactivate = useMutation({
    mutationFn: () => billingService.reactivate(),
    onSuccess: async () => {
      await refresh();
      toast({ title: t("billing.tab.reactivate") });
    },
  });

  if (mine.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-44 w-full rounded-card" />
        <Skeleton className="h-24 w-full rounded-card" />
      </div>
    );
  }
  if (mine.isError) return <ErrorState message={mine.error?.message} onRetry={mine.refetch} />;

  const data = mine.data;
  const subscription = data?.subscription;
  const period = subscription?.price?.period ?? "monthly";
  const endsAt = subscription?.current_period_end;

  if (!subscription) {
    return (
      <div className="rounded-card border border-line bg-surface p-6 text-center">
        <CreditCard className="mx-auto h-8 w-8 text-ink-subtle" aria-hidden="true" />
        <p className="mt-3 text-sm text-ink-muted">{t("billing.status.none")}</p>
        <Link
          to="/plans"
          className="mt-4 inline-flex h-10 items-center rounded-field bg-brand px-4 text-sm font-medium text-brand-on"
        >
          {t("billing.choose_plan")}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Link
          to="/plans"
          className="text-sm text-brand underline underline-offset-4 hover:text-brand-hover"
        >
          {t("billing.see_all_plans")}
        </Link>
      </div>

      <SubscriptionCard
        subscription={subscription}
        busy={reactivate.isPending}
        taxLabel={includedTaxLabel(plans.data?.tax_note)}
        discount={data.discount}
        onChangePlan={() => setChangeOpen(true)}
        onCancel={() => setCancelOpen(true)}
        onReactivate={() => reactivate.mutate()}
      />

      <PaymentMethodCard method={data.payment_method} />

      <section>
        <h2 className="font-display text-[18px] font-semibold text-ink">{t("billing.tab.history")}</h2>
        <div className="mt-3">
          <BillingHistoryTable query={history} />
        </div>
      </section>

      <ChangePlanDialog
        open={changeOpen}
        onOpenChange={setChangeOpen}
        plans={plans.data?.plans ?? []}
        currentPlanId={subscription.plan?.id}
        period={period}
        onChanged={refresh}
      />
      <CancelDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        endsAt={endsAt}
        onCancelled={refresh}
      />
    </div>
  );
}

export default BillingTab;