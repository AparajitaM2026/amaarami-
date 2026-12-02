import { useState } from "react";
import { useParams } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CalendarClock, PlayCircle, TimerReset, XCircle } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/DsButton";
import { Modal } from "@/components/ui/DsModal";
import { Input } from "@/components/ui/DsFields";
import { DevBadge, Badge } from "@/components/ui/DsBadge";
import { StatusBadge } from "@/components/billing/StatusBadge";
import { ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { useAccess } from "@/hooks/useAccess";
import { useAdminSubscription, ADMIN_SUBS_KEY } from "@/hooks/useMonetisationAdmin";
import { useToast } from "@/components/ui/use-toast";
import { monetisationService } from "@/services/monetisationService";
import { formatLocal } from "@/domain/dates";
import { formatMoney } from "@/domain/money";
import { t } from "@/i18n";

function day(value) {
  return value ? formatLocal(value, { dateStyle: "medium", timeStyle: null }) : "—";
}

/** /admin/monetisation/subscriptions/:id — timeline, money and lifecycle actions. */
export function SubscriptionDetailPage() {
  const { subscriptionId } = useParams({ strict: false });
  const query = useAdminSubscription(subscriptionId);
  const access = useAccess();
  const canEdit = access.can("subscriptions", "edit");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [extendOpen, setExtendOpen] = useState(false);
  const [immediately, setImmediately] = useState(false);
  const [reason, setReason] = useState("");
  const [days, setDays] = useState("30");

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ADMIN_SUBS_KEY });
  };

  const cancel = useMutation({
    mutationFn: () =>
      monetisationService.cancelSubscription({ subscription_id: subscriptionId, immediately, reason }),
    onSuccess: async () => {
      await refresh();
      setCancelOpen(false);
      toast({ title: t("common.confirm") });
    },
  });

  const extend = useMutation({
    mutationFn: () => monetisationService.extendSubscription({ subscription_id: subscriptionId, days: Number(days) }),
    onSuccess: async () => {
      await refresh();
      setExtendOpen(false);
      toast({ title: t("common.save") });
    },
  });

  const dev = useMutation({
    mutationFn: (action) => monetisationService.devAction({ subscription_id: subscriptionId, action }),
    onSuccess: async () => {
      await refresh();
      await queryClient.invalidateQueries({ queryKey: ["admin", "billing", "transactions"] });
    },
  });

  if (query.isPending) return <Skeleton className="h-80 w-full rounded-card" />;
  if (query.isError) return <ErrorState message={query.error?.message} onRetry={query.refetch} />;

  const data = query.data || {};
  const subscription = data.subscription || (data.id ? data : null);
  const account = data.account || subscription?.account || null;
  const events = data.events ?? [];
  const transactions = data.transactions ?? [];
  const invoices = data.invoices ?? [];

  if (!subscription) {
    return <ErrorState message="Subscription not found" onRetry={query.refetch} />;
  }

  return (
    <div>
      <Link
        to="/admin/monetisation/subscriptions"
        className="mb-3 inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t("monetisation.subs_title")}
      </Link>

      <PageHeader
        title={`${account?.email ?? subscription?.account_id ?? "Subscription"} · ${subscription?.plan?.name ?? ""}`}
        subtitle={t("monetisation.detail_title")}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" disabled={!canEdit} onClick={() => setExtendOpen(true)}>
              <CalendarClock className="h-4 w-4" aria-hidden="true" />
              {t("monetisation.extend")}
            </Button>
            <Button size="sm" variant="danger" disabled={!canEdit} onClick={() => setCancelOpen(true)}>
              <XCircle className="h-4 w-4" aria-hidden="true" />
              {t("monetisation.cancel_sub")}
            </Button>
          </div>
        }
      />

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <StatusBadge status={subscription.status} />
        <Badge variant="neutral">{subscription.source}</Badge>
        {subscription.is_simulated ? <DevBadge /> : null}
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          [t("monetisation.plan"), subscription.plan?.name ?? "—"],
          [t("billing.tab.next_billing"), day(subscription.current_period_end)],
          [t("billing.tab.trial_ends"), day(subscription.trial_end)],
          [
            t("billing.checkout.price"),
            subscription.price
              ? formatMoney(subscription.price.amount_minor, subscription.price.currency)
              : "—",
          ],
        ].map(([label, value]) => (
          <div key={label} className="rounded-card border border-line bg-surface p-4">
            <p className="text-[12px] uppercase tracking-[0.08em] text-ink-subtle">{label}</p>
            <p className="mt-1 text-sm text-ink">{value}</p>
          </div>
        ))}
      </div>

      <section className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-[18px] font-semibold text-ink">{t("monetisation.dev_actions")}</h2>
          <DevBadge />
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="secondary"
            loading={dev.isPending && dev.variables === "run_renewal"}
            disabled={!canEdit || dev.isPending}
            onClick={() => dev.mutate("run_renewal")}
          >
            <PlayCircle className="h-4 w-4" aria-hidden="true" />
            {t("monetisation.run_renewal")}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            loading={dev.isPending && dev.variables === "jump_to_period_end"}
            disabled={!canEdit || dev.isPending}
            onClick={() => dev.mutate("jump_to_period_end")}
          >
            <TimerReset className="h-4 w-4" aria-hidden="true" />
            {t("monetisation.jump_to_end")}
          </Button>
        </div>
      </section>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <section>
          <h2 className="font-display text-[18px] font-semibold text-ink">{t("monetisation.events")}</h2>
          {events.length === 0 ? (
            <p className="mt-2 text-sm text-ink-muted">{t("monetisation.no_events")}</p>
          ) : (
            <ol className="mt-3 space-y-3 border-s border-line ps-4">
              {events.map((event) => (
                <li key={event.id} className="relative">
                  <span className="absolute -start-[21px] top-1.5 h-2 w-2 rounded-full bg-brand" aria-hidden="true" />
                  <p className="text-sm text-ink">{event.event_type}</p>
                  <p className="text-[12px] text-ink-subtle">
                    {day(event.created_date)} · {event.source}
                    {event.to_status ? ` · ${event.to_status}` : ""}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section>
          <h2 className="font-display text-[18px] font-semibold text-ink">{t("monetisation.transactions")}</h2>
          {transactions.length === 0 ? (
            <p className="mt-2 text-sm text-ink-muted">{t("monetisation.empty")}</p>
          ) : (
            <ul className="mt-3 divide-y divide-line rounded-card border border-line">
              {transactions.map((row) => (
                <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm">
                  <span className="text-ink">
                    {row.txn_type} · {formatMoney(row.amount_minor, row.currency)}
                  </span>
                  <span className="flex items-center gap-2 text-ink-subtle">
                    <Badge variant={row.status === "succeeded" ? "success" : row.status === "failed" ? "danger" : "warning"}>
                      {row.status}
                    </Badge>
                    {row.invoice_no}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <Modal
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title={t("monetisation.cancel_sub")}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setCancelOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button variant="danger" size="sm" loading={cancel.isPending} onClick={() => cancel.mutate()}>
              {t("common.confirm")}
            </Button>
          </>
        }
      >
        <div className="mt-4 space-y-3">
          <label className="flex items-center gap-2 text-sm text-ink-muted">
            <input
              type="checkbox"
              checked={immediately}
              onChange={(event) => setImmediately(event.target.checked)}
              className="h-4 w-4"
            />
            {t("monetisation.cancel_now")}
          </label>
          <label className="block text-sm text-ink-muted">
            {t("monetisation.reason")}
            <Input value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1" />
          </label>
        </div>
      </Modal>

      <Modal
        open={extendOpen}
        onOpenChange={setExtendOpen}
        title={t("monetisation.extend_title")}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setExtendOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button size="sm" loading={extend.isPending} onClick={() => extend.mutate()}>
              {t("common.save")}
            </Button>
          </>
        }
      >
        <label className="mt-4 block text-sm text-ink-muted">
          {t("monetisation.extend_days")}
          <Input
            type="number"
            min={1}
            value={days}
            onChange={(event) => setDays(event.target.value)}
            className="mt-1 w-28"
          />
        </label>
      </Modal>
    </div>
  );
}

export default SubscriptionDetailPage;