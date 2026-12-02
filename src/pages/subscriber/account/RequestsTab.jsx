import { Link } from "@tanstack/react-router";
import { Film } from "lucide-react";
import { Badge } from "@/components/ui/DsBadge";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { RequestTitleForm } from "@/components/help/RequestTitleForm";
import { useMyRequests } from "@/hooks/useContentRequests";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

const STATUS_VARIANTS = {
  new: "neutral",
  under_review: "info",
  planned: "warning",
  added: "success",
  declined: "danger",
};

/** /account/requests — my title requests and the form. */
export function RequestsTab() {
  const query = useMyRequests();
  const rows = query.data?.items ?? [];

  return (
    <div className="space-y-5">
      <section className="rounded-card border border-line bg-surface p-4">
        <h3 className="font-display text-[17px] font-semibold text-ink">{t("help.requests.title")}</h3>
        <p className="mb-3 mt-1 text-sm text-ink-muted">{t("help.requests.body")}</p>
        <RequestTitleForm />
      </section>

      {query.isPending ? (
        <Skeleton className="h-40 w-full rounded-card" />
      ) : query.isError ? (
        <ErrorState message={query.error?.message} onRetry={query.refetch} />
      ) : rows.length ? (
        <ul className="divide-y divide-line rounded-card border border-line bg-surface">
          {rows.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">{row.requested_title}</p>
                <p className="mt-0.5 text-[12px] text-ink-muted">
                  {t("help.requests.votes", { count: row.vote_count })} ·{" "}
                  {formatLocal(row.created_date, { dateStyle: "medium", timeStyle: null })}
                  {row.linked_title_published ? ` · ${t("help.requests.available")}` : ""}
                </p>
              </div>
              <Badge variant={STATUS_VARIANTS[row.status] ?? "neutral"}>{t(`help.requests.status.${row.status}`)}</Badge>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={Film}
          title={t("help.requests.empty_title")}
          message={t("help.requests.empty_body")}
          action={
            <Link to="/help" className="text-sm font-medium text-brand hover:underline">
              {t("help.back_to_help")}
            </Link>
          }
        />
      )}
    </div>
  );
}

export default RequestsTab;