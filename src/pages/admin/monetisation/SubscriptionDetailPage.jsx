import { useState } from "react";
import { Link, useParams } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CalendarClock, XCircle } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/DsButton";
import { Modal } from "@/components/ui/DsModal";
import { Input } from "@/components/ui/DsFields";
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

const day = (value) => formatLocal(value, { dateStyle: "medium", timeStyle: null });

/** /admin/monetisation/subscriptions/:id — one viewer's ad-free access and payments. */
export function SubscriptionDetailPage() {
  const { subscriptionId } = useParams({ strict: false });
  const query = useAdminSubscription(subscriptionId);
  const canEdit = useAccess().can("subscriptions", "edit");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [dialog, setDialog] = useState("");
  const [days, setDays] = useState("30");
  const [reason, setReason] = useState("");

  const finish = async (message) => {
    await queryClient.invalidateQueries({ queryKey: ADMIN_SUBS_KEY });
    setDialog("");
    toast({ title: message });
  };
  const extend = useMutation({
    mutationFn: () => monetisationService.extendSubscription({ subscription_id: subscriptionId, days: Number(days) }),
    onSuccess: () => finish(t("adfree.extended")),
  });
  const stop = useMutation({
    mutationFn: () => monetisationService.cancelSubscription({ subscription_id: subscriptionId, reason }),
    onSuccess: () => finish(t("adfree.stopped")),
  });

  if (query.isPending) return <Skeleton className="h-80 w-full rounded-card" />;
  if (query.isError) return <ErrorState message={query.error?.message} onRetry={query.refetch} />;

  const { subscription, payments } = query.data;
  const facts = [
    [t("adfree.ends"), day(subscription.current_period_end)],
    [t("adfree.started"), day(subscription.created_at)],
    [t("adfree.source"), t(subscription.source === "paid" ? "adfree.paid" : "adfree.gift")],
    [t("adfree.plan"), subscription.plan_name],
  ];

  return (
    <div>
      <Link
        to="/admin/monetisation/subscriptions"
        className="mb-3 inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t("adfree.title")}
      </Link>

      <PageHeader
        title={subscription.account_email || subscription.account_id}
        actions={
          canEdit ? (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => setDialog("extend")}>
                <CalendarClock className="h-4 w-4" aria-hidden="true" />
                {t("adfree.extend")}
              </Button>
              {subscription.status === "active" ? (
                <Button size="sm" variant="danger" onClick={() => setDialog("stop")}>
                  <XCircle className="h-4 w-4" aria-hidden="true" />
                  {t("adfree.stop")}
                </Button>
              ) : null}
            </div>
          ) : null
        }
      />

      <div className="mt-4">
        <StatusBadge status={subscription.status} />
      </div>

      <dl className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {facts.map(([label, value]) => (
          <div key={label} className="rounded-card border border-line bg-surface p-4">
            <dt className="text-[12px] uppercase tracking-[0.08em] text-ink-subtle">{label}</dt>
            <dd className="mt-1 text-sm text-ink">{value}</dd>
          </div>
        ))}
      </dl>

      <section className="mt-6">
        <h2 className="font-display text-[18px] font-semibold text-ink">{t("adfree.payments")}</h2>
        {payments.length === 0 ? (
          <p className="mt-2 text-sm text-ink-muted">{t("adfree.no_payments")}</p>
        ) : (
          <ul className="mt-3 divide-y divide-line rounded-card border border-line">
            {payments.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm">
                <span className="text-ink">{formatMoney(row.amount_minor, row.currency)}</span>
                <span className="text-ink-subtle">
                  {day(row.created_at)} · {row.provider} · {row.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modal
        open={dialog === "extend"}
        onOpenChange={(open) => setDialog(open ? "extend" : "")}
        title={t("adfree.extend")}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setDialog("")}>{t("common.cancel")}</Button>
            <Button size="sm" loading={extend.isPending} onClick={() => extend.mutate()}>{t("adfree.extend")}</Button>
          </>
        }
      >
        <label className="mt-4 block text-sm text-ink-muted">
          {t("adfree.days")}
          <Input type="number" min={1} value={days} onChange={(event) => setDays(event.target.value)} className="mt-1 w-28" />
        </label>
        {extend.isError ? <p role="alert" className="mt-3 text-sm text-danger">{extend.error?.message}</p> : null}
      </Modal>

      <Modal
        open={dialog === "stop"}
        onOpenChange={(open) => setDialog(open ? "stop" : "")}
        title={t("adfree.stop")}
        description={t("adfree.stop_body")}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setDialog("")}>{t("common.cancel")}</Button>
            <Button variant="danger" size="sm" loading={stop.isPending} onClick={() => stop.mutate()}>{t("adfree.stop")}</Button>
          </>
        }
      >
        <label className="mt-4 block text-sm text-ink-muted">
          {t("adfree.reason")}
          <Input value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1" />
        </label>
        {stop.isError ? <p role="alert" className="mt-3 text-sm text-danger">{stop.error?.message}</p> : null}
      </Modal>
    </div>
  );
}

export default SubscriptionDetailPage;
