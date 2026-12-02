import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, Star } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { Textarea } from "@/components/ui/DsFields";
import { ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { TicketStatusPill } from "@/components/support/TicketStatusPill";
import { TicketThread } from "@/components/support/TicketThread";
import { TicketComposer } from "@/components/support/TicketComposer";
import { useMyTicket, useTicketMutations } from "@/hooks/useSupport";
import { formatLocal } from "@/domain/dates";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

function CsatPrompt({ onSubmit, busy }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  return (
    <div className="rounded-card border border-line bg-surface-elevated p-4">
      <p className="text-sm font-medium text-ink">{t("support.csat.question")}</p>
      <div className="mt-2 flex gap-1">
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            key={value}
            type="button"
            aria-label={t("support.csat.rate", { value })}
            onClick={() => setRating(value)}
            className={cn("rounded p-0.5", value <= rating ? "text-brand" : "text-ink-subtle hover:text-ink")}
          >
            <Star className="h-6 w-6" fill={value <= rating ? "currentColor" : "none"} aria-hidden="true" />
          </button>
        ))}
      </div>
      <Textarea
        rows={3}
        maxLength={600}
        className="mt-3"
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        placeholder={t("support.csat.comment_placeholder")}
      />
      <Button
        size="sm"
        className="mt-2"
        disabled={rating === 0}
        loading={busy}
        onClick={() => onSubmit({ rating, comment: comment.trim() })}
      >
        {t("support.csat.submit")}
      </Button>
    </div>
  );
}

/** /account/support/{id} — the customer's conversation. */
export function MyTicketPage({ ticketId }) {
  const query = useMyTicket(ticketId);
  const { reply, act } = useTicketMutations(ticketId);
  const ticket = query.data?.ticket;
  const messages = query.data?.messages ?? [];

  if (query.isPending) {
    return <Skeleton className="h-64 w-full rounded-card" />;
  }
  if (query.isError) {
    return <ErrorState message={query.error?.message} onRetry={query.refetch} />;
  }

  const closed = ticket.status === "closed" || (ticket.status === "resolved" && !ticket.can_reopen);
  const showCsat = Boolean(ticket.resolved_at) && !ticket.csat_rating;

  return (
    <div className="space-y-4">
      <Link to="/account/support" className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink">
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        {t("support.back")}
      </Link>

      <div className="rounded-card border border-line bg-surface p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[12px] text-ink-subtle">{ticket.ticket_number}</p>
            <h2 className="font-display text-[18px] font-semibold text-ink">{ticket.subject}</h2>
            <p className="mt-1 text-[12px] text-ink-muted">
              {t("support.opened", {
                date: formatLocal(ticket.created_at, { dateStyle: "medium", timeStyle: "short" }),
              })}
            </p>
          </div>
          <TicketStatusPill status={ticket.status} />
        </div>
      </div>

      <TicketThread messages={messages} />

      {showCsat ? <CsatPrompt onSubmit={(payload) => act.mutate({ action: "rate", ...payload })} busy={act.isPending} /> : null}
      {ticket.csat_rating ? (
        <p className="text-[13px] text-ink-muted">{t("support.csat.thanks", { rating: ticket.csat_rating })}</p>
      ) : null}

      {closed ? (
        <div className="rounded-card border border-line bg-surface p-4">
          <p className="text-sm text-ink">{t("support.closed_title")}</p>
          <p className="mt-1 text-[13px] text-ink-muted">{t("support.closed_body")}</p>
          <Link
            to="/help/contact"
            className="mt-3 inline-flex h-9 items-center rounded-field bg-brand px-3 text-sm font-medium text-brand-on hover:bg-brand-hover"
          >
            {t("support.start_new")}
          </Link>
        </div>
      ) : (
        <>
          <TicketComposer
            busy={reply.isPending}
            onSubmit={(payload) => reply.mutateAsync(payload)}
            placeholder={t("support.reply_placeholder")}
          />
          {reply.isError ? <p className="text-sm text-danger">{reply.error?.message}</p> : null}
          {ticket.status !== "resolved" ? (
            <Button
              variant="secondary"
              size="sm"
              loading={act.isPending}
              onClick={() => act.mutate({ action: "resolve" })}
            >
              {t("support.mark_resolved")}
            </Button>
          ) : null}
        </>
      )}
    </div>
  );
}

export default MyTicketPage;