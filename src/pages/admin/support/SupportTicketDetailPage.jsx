import { useState } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft, Clock } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/DsButton";
import { Badge } from "@/components/ui/DsBadge";
import { Select } from "@/components/ui/DsFields";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { ErrorState } from "@/components/ui/States";
import { useToast } from "@/components/ui/use-toast";
import { TicketThread } from "@/components/support/TicketThread";
import { TicketContextPanel } from "@/components/admin/support/TicketContextPanel";
import { StaffReplyComposer } from "@/components/admin/support/StaffReplyComposer";
import {
  PRIORITY_VARIANT,
  STATUS_VARIANT,
  priorityOptions,
  priorityLabel,
  statusLabel,
  statusOptions,
} from "@/components/admin/support/ticketMeta";
import { useAdminTicket, useAdminTickets, useCannedReplies, useTicketMutations } from "@/hooks/useSupport";
import { useAdminSubscriber } from "@/hooks/useAdminSubscribers";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

/** /admin/subscribers/support-tickets/:ticketId — one conversation, full context. */
export function SupportTicketDetailPage({ ticketId }) {
  const { toast } = useToast();
  const router = useRouter();
  const query = useAdminTicket(ticketId);
  const canned = useCannedReplies();
  const staff = useAdminTickets({ status: [], page: 1, page_size: 1 });
  const ticket = query.data?.ticket;
  const subscriber = useAdminSubscriber(ticket?.account_id);
  const { reply, act } = useTicketMutations(ticketId);
  const [error, setError] = useState("");

  if (query.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full rounded-card" />
      </div>
    );
  }
  if (query.isError) return <ErrorState message={query.error?.message} onRetry={query.refetch} />;

  const assignees = staff.data?.assignees ?? [];
  const planName = subscriber.data?.subscription?.plan_name ?? ticket.context?.plan ?? "";
  const when = (value) =>
    value ? formatLocal(value, { dateStyle: "medium", timeStyle: "short" }) : "—";

  const send = async (payload) => {
    setError("");
    try {
      await reply.mutateAsync(payload);
      toast({ title: t("adminSupport.detail.reply_sent") });
    } catch (sendError) {
      setError(sendError?.message ?? "");
    }
  };

  const change = async (payload) => {
    setError("");
    try {
      await act.mutateAsync(payload);
      await router.invalidate();
    } catch (changeError) {
      setError(changeError?.message ?? "");
    }
  };

  return (
    <div className="space-y-5">
      <Link
        to="/admin/subscribers/support-tickets"
        className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t("adminSupport.detail.back")}
      </Link>

      <PageHeader
        title={ticket.subject}
        subtitle={`${ticket.ticket_number} · ${ticket.contact_name || ticket.contact_email || ""}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={STATUS_VARIANT[ticket.status] ?? "neutral"}>{statusLabel(ticket.status)}</Badge>
            <Badge variant={PRIORITY_VARIANT[ticket.priority] ?? "neutral"}>
              {priorityLabel(ticket.priority)}
            </Badge>
            {ticket.sla_due_at ? (
              <span className="inline-flex items-center gap-1 text-[12px] text-ink-muted">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {t("adminSupport.detail.sla_due", { when: when(ticket.sla_due_at) })}
              </span>
            ) : null}
          </div>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <TicketThread messages={query.data.messages} customerLabel={ticket.contact_name || ticket.contact_email} />
          <StaffReplyComposer
            ticket={ticket}
            planName={planName}
            canned={(canned.data?.items ?? []).filter((row) => row.is_active !== false)}
            busy={reply.isPending}
            onSubmit={send}
          />
          {error ? <p className="text-[13px] text-danger">{error}</p> : null}
        </div>

        <div className="space-y-4">
          <section className="rounded-card border border-line bg-surface p-4">
            <h2 className="font-display text-[16px] font-semibold text-ink">
              {t("adminSupport.detail.triage")}
            </h2>
            <div className="mt-3 space-y-3">
              <div className="space-y-1">
                <span className="text-[12px] uppercase tracking-[0.06em] text-ink-subtle">
                  {t("adminSupport.detail.assignee")}
                </span>
                <Select
                  value={ticket.assigned_to_user_id || ""}
                  options={[
                    { value: "", label: t("adminSupport.filter.unassigned") },
                    ...assignees.map((row) => ({ value: row.id, label: row.name })),
                  ]}
                  onValueChange={(next) => change({ action: "assign", assigned_to_user_id: next })}
                />
              </div>
              <div className="space-y-1">
                <span className="text-[12px] uppercase tracking-[0.06em] text-ink-subtle">
                  {t("adminSupport.detail.status")}
                </span>
                <Select
                  value={ticket.status}
                  options={statusOptions()}
                  onValueChange={(next) => change({ action: "status", status: next })}
                />
              </div>
              <div className="space-y-1">
                <span className="text-[12px] uppercase tracking-[0.06em] text-ink-subtle">
                  {t("adminSupport.detail.priority")}
                </span>
                <Select
                  value={ticket.priority}
                  options={priorityOptions()}
                  onValueChange={(next) => change({ action: "priority", priority: next })}
                />
              </div>
            </div>
            <dl className="mt-4 space-y-1.5 border-t border-line pt-3 text-[12px] text-ink-muted">
              <div className="flex justify-between gap-2">
                <dt>{t("adminSupport.detail.opened")}</dt>
                <dd className="text-ink">{when(ticket.created_at)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>{t("adminSupport.detail.first_response")}</dt>
                <dd className="text-ink">{when(ticket.first_response_at)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>{t("adminSupport.detail.csat")}</dt>
                <dd className="text-ink">{ticket.csat_rating ? `${ticket.csat_rating} / 5` : "—"}</dd>
              </div>
            </dl>
          </section>

          <TicketContextPanel ticket={ticket} subscriber={subscriber.data} />
        </div>
      </div>
    </div>
  );
}

export default SupportTicketDetailPage;