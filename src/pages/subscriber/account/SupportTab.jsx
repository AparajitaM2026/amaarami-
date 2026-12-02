import { Link } from "@tanstack/react-router";
import { Inbox } from "lucide-react";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { TicketStatusPill } from "@/components/support/TicketStatusPill";
import { useMyTickets } from "@/hooks/useSupport";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

/** /account/support — my support requests. */
export function SupportTab() {
  const query = useMyTickets();
  const rows = query.data?.items ?? [];

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-muted">{t("support.list_note")}</p>
        <Link
          to="/help/contact"
          className="inline-flex h-9 items-center rounded-field bg-brand px-3 text-sm font-medium text-brand-on transition-colors hover:bg-brand-hover"
        >
          {t("support.new_request")}
        </Link>
      </div>

      {query.isPending ? (
        <Skeleton className="h-48 w-full rounded-card" />
      ) : query.isError ? (
        <ErrorState message={query.error?.message} onRetry={query.refetch} />
      ) : rows.length ? (
        <ul className="divide-y divide-line rounded-card border border-line bg-surface">
          {rows.map((ticket) => (
            <li key={ticket.id}>
              <Link
                to="/account/support/$ticketId"
                params={{ ticketId: ticket.id }}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 transition-colors hover:bg-white/5"
              >
                <span className="min-w-0">
                  <span className="block text-[12px] text-ink-subtle">{ticket.ticket_number}</span>
                  <span className="block truncate text-sm font-medium text-ink">{ticket.subject}</span>
                  <span className="mt-0.5 block text-[12px] text-ink-muted">
                    {t("support.updated", {
                      date: formatLocal(ticket.last_update_at, { dateStyle: "medium", timeStyle: "short" }),
                    })}
                    {ticket.awaiting_customer ? ` · ${t("support.awaiting_you")}` : ""}
                  </span>
                </span>
                <TicketStatusPill status={ticket.status} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={Inbox}
          title={t("support.empty_title")}
          message={t("support.empty_body")}
          action={
            <Link
              to="/help/contact"
              className="inline-flex h-9 items-center rounded-field bg-brand px-3 text-sm font-medium text-brand-on hover:bg-brand-hover"
            >
              {t("support.new_request")}
            </Link>
          }
        />
      )}
    </div>
  );
}

export default SupportTab;