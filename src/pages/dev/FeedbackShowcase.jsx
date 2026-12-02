import { useState } from "react";
import { Clapperboard } from "lucide-react";
import { Pagination } from "@/components/ui/DsPagination";
import { Skeleton, Spinner } from "@/components/ui/DsSkeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Button } from "@/components/ui/DsButton";
import { t } from "@/i18n";

export function FeedbackShowcase() {
  const [page, setPage] = useState(1);

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <h2 className="font-display text-[20px] font-semibold text-ink">{t("ds.feedback")}</h2>
        <div className="flex flex-wrap items-center gap-4">
          <Spinner />
          <Skeleton className="h-11 w-40" />
          <Skeleton className="h-11 w-24 rounded-full" />
        </div>
        <EmptyState
          icon={Clapperboard}
          title={t("ds.empty")}
          message={t("ds.empty_message")}
          action={
            <Button size="sm" variant="secondary">
              {t("common.see_all")}
            </Button>
          }
        />
        <ErrorState message={t("ds.error_message")} onRetry={() => undefined} />
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-[20px] font-semibold text-ink">{t("ds.data")}</h2>
        <div className="rounded-card border border-line bg-surface p-5">
          <PageHeader
            title={t("ds.table_title")}
            subtitle={t("ds.sample_synopsis")}
            actions={
              <Button size="sm" variant="secondary">
                {t("common.see_all")}
              </Button>
            }
          />
          <Pagination page={page} pageCount={6} onPageChange={setPage} />
        </div>
      </section>
    </div>
  );
}

export default FeedbackShowcase;