import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Gift } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/DsButton";
import { Input, Select } from "@/components/ui/DsFields";
import { Badge } from "@/components/ui/DsBadge";
import { StatusBadge } from "@/components/billing/StatusBadge";
import { GrantComplimentaryModal } from "@/components/admin/billing/GrantComplimentaryModal";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { useAdminSubscriptions } from "@/hooks/useMonetisationAdmin";
import { useAccess } from "@/hooks/useAccess";
import { SUBSCRIPTION_SOURCE, SUBSCRIPTION_STATUS } from "@/domain/enums";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

/** /admin/monetisation/subscriptions — every subscription, filterable. */
export function SubscriptionsPage() {
  const access = useAccess();
  const canEdit = access.can("subscriptions", "edit");
  const [filters, setFilters] = useState({ simulated: "include", search: "" });
  const query = useAdminSubscriptions(filters);
  const [grantOpen, setGrantOpen] = useState(false);

  const rows = query.data?.items ?? [];

  return (
    <div>
      <PageHeader
        title={t("monetisation.subs_title")}
        subtitle={t("monetisation.subs_subtitle")}
        actions={
          canEdit ? (
            <Button size="sm" onClick={() => setGrantOpen(true)}>
              <Gift className="h-4 w-4" aria-hidden="true" />
              {t("monetisation.grant")}
            </Button>
          ) : null
        }
      />

      <div className="mt-6 flex flex-wrap items-end gap-3">
        <div className="w-48">
          <Select
            value={filters.status ?? ""}
            onValueChange={(value) => setFilters((current) => ({ ...current, status: value || undefined }))}
            options={[
              { value: "", label: t("monetisation.status") },
              ...SUBSCRIPTION_STATUS.map((value) => ({ value, label: t(`billing.status.${value}`) })),
            ]}
          />
        </div>
        <div className="w-44">
          <Select
            value={filters.source ?? ""}
            onValueChange={(value) => setFilters((current) => ({ ...current, source: value || undefined }))}
            options={[
              { value: "", label: t("monetisation.source") },
              ...SUBSCRIPTION_SOURCE.map((value) => ({ value, label: value })),
            ]}
          />
        </div>
        <Input
          placeholder={t("monetisation.search")}
          value={filters.search ?? ""}
          onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
          className="h-11 w-64"
        />
      </div>

      <div className="mt-4">
        {query.isPending ? (
          <Skeleton className="h-64 w-full rounded-card" />
        ) : query.isError ? (
          <ErrorState message={query.error?.message} onRetry={query.refetch} />
        ) : rows.length === 0 ? (
          <EmptyState title={t("monetisation.empty")} />
        ) : (
          <div className="overflow-x-auto rounded-card border border-line">
            <table className="w-full min-w-[900px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-line bg-surface-elevated text-[12px] uppercase tracking-[0.06em] text-ink-subtle">
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.email")}</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.name")}</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.market")}</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.status")}</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.source")}</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.period_end")}</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.simulated")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-b border-line/60 last:border-0 hover:bg-white/5">
                    <td className="px-4 py-3">
                      <Link
                        to="/admin/monetisation/subscriptions/$subscriptionId"
                        params={{ subscriptionId: row.id }}
                        className="text-brand underline underline-offset-4"
                      >
                        {row.account_email || row.account_id}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-ink">{row.plan_name}</td>
                    <td className="px-4 py-3 text-ink-muted">{row.market_code}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="px-4 py-3 text-ink-muted">{row.source}</td>
                    <td className="px-4 py-3 text-ink-muted">
                      {row.current_period_end
                        ? formatLocal(row.current_period_end, { dateStyle: "medium", timeStyle: null })
                        : "—"}
                    </td>
                    <td className="px-4 py-3">
                      {row.is_simulated ? <Badge variant="warning">{t("monetisation.simulated")}</Badge> : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <GrantComplimentaryModal open={grantOpen} onOpenChange={setGrantOpen} />
    </div>
  );
}

export default SubscriptionsPage;