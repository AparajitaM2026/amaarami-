import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Tabs, TabPanel } from "@/components/ui/DsTabs";
import { Button } from "@/components/ui/DsButton";
import { Badge } from "@/components/ui/DsBadge";
import { ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { PlanEditorModal } from "@/components/admin/billing/PlanEditorModal";
import { PriceMatrix } from "@/components/admin/billing/PriceMatrix";
import { TaxRulesTab } from "@/components/admin/billing/TaxRulesTab";
import { useAccess } from "@/hooks/useAccess";
import { useAdminPlans, useAdminTaxRules, ADMIN_PLANS_KEY, ADMIN_TAX_KEY } from "@/hooks/useMonetisationAdmin";
import { useToast } from "@/components/ui/use-toast";
import { monetisationService } from "@/services/monetisationService";
import { t } from "@/i18n";

/** /admin/monetisation/plans — plan table, price matrix and tax rules. */
export function PlansAdminPage() {
  const access = useAccess();
  const canEdit = access.can("plans", "edit");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const plans = useAdminPlans();
  const tax = useAdminTaxRules();
  const [editing, setEditing] = useState(null);
  const [open, setOpen] = useState(false);

  const savePlan = useMutation({
    mutationFn: (data) => monetisationService.upsertPlan(data),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ADMIN_PLANS_KEY });
      setOpen(false);
      toast({ title: t("common.save") });
    },
  });

  const savePrice = useMutation({
    mutationFn: (data) => monetisationService.upsertPrice(data),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ADMIN_PLANS_KEY });
    },
  });

  const seed = useMutation({
    mutationFn: () => monetisationService.seedDefaults(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ADMIN_PLANS_KEY });
      await queryClient.invalidateQueries({ queryKey: ADMIN_TAX_KEY });
      toast({ title: t("common.save") });
    },
  });

  if (plans.isError) return <ErrorState message={plans.error?.message} onRetry={plans.refetch} />;

  const data = plans.data;
  const list = data?.plans ?? [];

  return (
    <div>
      <PageHeader
        title={t("monetisation.plans_title")}
        subtitle={t("monetisation.plans_subtitle")}
        actions={
          <div className="flex flex-wrap gap-2">
            {list.length === 0 ? (
              <Button
                variant="secondary"
                size="sm"
                loading={seed.isPending}
                disabled={!canEdit}
                onClick={() => seed.mutate()}
              >
                {t("monetisation.load_default_plans")}
              </Button>
            ) : null}
            <Button
              size="sm"
              disabled={!canEdit}
              onClick={() => {
                setEditing(null);
                setOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t("monetisation.new_plan")}
            </Button>
          </div>
        }
      />

      <Tabs
        defaultValue="plans"
        items={[
          { value: "plans", label: t("monetisation.tab_plans") },
          { value: "taxes", label: t("monetisation.tab_taxes") },
        ]}
        className="mt-6"
      >
        <TabPanel value="plans" className="text-ink">
          {plans.isPending || !data ? (
            <Skeleton className="h-56 w-full rounded-card" />
          ) : (
            <div className="space-y-6">
              <div className="overflow-x-auto rounded-card border border-line">
                <table className="w-full min-w-[960px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-line bg-surface-elevated text-[12px] uppercase tracking-[0.06em] text-ink-subtle">
                      <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.name")}</th>
                      <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.sort_order")}</th>
                      <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.highlight_label")}</th>
                      <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.tier")}</th>
                      <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.max_profiles")}</th>
                      <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.max_streams")}</th>
                      <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.max_devices")}</th>
                      <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.max_quality")}</th>
                      <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.active")}</th>
                      <th scope="col" className="px-4 py-2.5 text-end font-medium" />
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((plan) => (
                      <tr key={plan.id} className="border-b border-line/60 last:border-0">
                        <td className="px-4 py-3">
                          <p className="font-medium text-ink">{plan.name}</p>
                          <p className="text-[12px] text-ink-subtle">{plan.code}</p>
                        </td>
                        <td className="px-4 py-3 text-ink-muted">{plan.sort_order}</td>
                        <td className="px-4 py-3">
                          {plan.highlight_label ? (
                            <Badge variant="info">{plan.highlight_label}</Badge>
                          ) : (
                            <span className="text-ink-subtle">–</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-ink-muted">{plan.tier_rank}</td>
                        <td className="px-4 py-3 text-ink-muted">{plan.max_profiles}</td>
                        <td className="px-4 py-3 text-ink-muted">{plan.max_streams}</td>
                        <td className="px-4 py-3 text-ink-muted">{plan.max_devices}</td>
                        <td className="px-4 py-3 text-ink-muted">{plan.max_quality.toUpperCase()}</td>
                        <td className="px-4 py-3">
                          <Badge variant={plan.is_active ? "success" : "neutral"}>
                            {plan.is_active ? t("monetisation.active") : t("monetisation.deactivate")}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-end">
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={!canEdit}
                            onClick={() => {
                              setEditing(plan);
                              setOpen(true);
                            }}
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                            {t("common.save")}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <PriceMatrix
                plans={list}
                markets={data?.markets ?? []}
                canEdit={canEdit}
                saving={savePrice.isPending}
                onSave={(payload) => savePrice.mutateAsync(payload)}
                onDeactivate={async (id) => {
                  await monetisationService.deactivatePrice(id);
                  await queryClient.invalidateQueries({ queryKey: ADMIN_PLANS_KEY });
                }}
              />
            </div>
          )}
        </TabPanel>
        <TabPanel value="taxes" className="text-ink">
          <TaxRulesTab
            query={tax}
            canEdit={canEdit}
            saving={false}
            onSave={async (payload) => {
              await monetisationService.upsertTaxRule(payload);
              await queryClient.invalidateQueries({ queryKey: ADMIN_TAX_KEY });
            }}
          />
        </TabPanel>
      </Tabs>

      <PlanEditorModal
        open={open}
        onOpenChange={setOpen}
        plan={editing}
        saving={savePlan.isPending}
        onSave={(form) => savePlan.mutate(form)}
      />
    </div>
  );
}

export default PlansAdminPage;