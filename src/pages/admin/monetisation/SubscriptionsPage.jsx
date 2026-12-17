import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Gift } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/DsButton";
import { Input, Select } from "@/components/ui/DsFields";
import { StatusBadge } from "@/components/billing/StatusBadge";
import { GrantComplimentaryModal } from "@/components/admin/billing/GrantComplimentaryModal";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { useAdminSubscriptions } from "@/hooks/useMonetisationAdmin";
import { useAccess } from "@/hooks/useAccess";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

const STATUSES = ["active", "trialing", "expired", "cancelled"];
const HEAD = "px-4 py-2.5 text-start font-medium";

/** /admin/monetisation/subscriptions — who watches without ads, and until when. */
export function SubscriptionsPage() {
  const access = useAccess();
  const [filters, setFilters] = useState({ search: "", status: "", page_size: 200 });
  const query = useAdminSubscriptions(filters);
  const [giveOpen, setGiveOpen] = useState(false);
  const rows = query.data?.items ?? [];

  return (
    <div>
      <PageHeader
        title={t("adfree.title")}
        subtitle={t("adfree.subtitle")}
        actions={
          access.can("subscriptions", "edit") ? (
            <Button size="sm" onClick={() => setGiveOpen(true)}>
              <Gift className="h-4 w-4" aria-hidden="true" />
              {t("adfree.give")}
            </Button>
          ) : null
        }
      />

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Input
          placeholder={t("adfree.email")}
          aria-label={t("adfree.email")}
          value={filters.search}
          onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
          className="h-11 w-64"
        />
        <div className="w-48">
          <Select
            value={filters.status}
            onValueChange={(status) => setFilters((current) => ({ ...current, status }))}
            options={[
              { value: "", label: t("adfree.any_status") },
              ...STATUSES.map((value) => ({ value, label: t(`billing.status.${value}`) })),
            ]}
          />
        </div>
      </div>

      <div className="mt-4">
        {query.isPending ? (
          <Skeleton className="h-64 w-full rounded-card" />
        ) : query.isError ? (
          <ErrorState message={query.error?.message} onRetry={query.refetch} />
        ) : rows.length === 0 ? (
          <EmptyState title={t("adfree.empty")} />
        ) : (
          <div className="overflow-x-auto rounded-card border border-line">
            <table className="w-full min-w-[720px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-line bg-surface-elevated text-[12px] uppercase tracking-[0.06em] text-ink-subtle">
                  <th scope="col" className={HEAD}>{t("monetisation.email")}</th>
                  <th scope="col" className={HEAD}>{t("monetisation.status")}</th>
                  <th scope="col" className={HEAD}>{t("adfree.ends")}</th>
                  <th scope="col" className={HEAD}>{t("adfree.source")}</th>
                  <th scope="col" className={HEAD}>{t("adfree.plan")}</th>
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
                    <td className="px-4 py-3"><StatusBadge status={row.status} /></td>
                    <td className="px-4 py-3 text-ink">
                      {formatLocal(row.current_period_end, { dateStyle: "medium", timeStyle: null })}
                    </td>
                    <td className="px-4 py-3 text-ink-muted">
                      {t(row.source === "paid" ? "adfree.paid" : "adfree.gift")}
                    </td>
                    <td className="px-4 py-3 text-ink-muted">{row.plan_name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <GrantComplimentaryModal open={giveOpen} onOpenChange={setGiveOpen} />
    </div>
  );
}

export default SubscriptionsPage;
