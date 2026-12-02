import { Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { HelpSearchBox } from "@/components/help/HelpSearchBox";
import { useCategoryArticles, useHelpHome } from "@/hooks/useHelp";
import { t } from "@/i18n";

export function HelpCategoryPage({ category }) {
  const home = useHelpHome();
  const articles = useCategoryArticles(category);
  const info = (home.data?.categories ?? []).find((row) => row.slug === category);
  const rows = articles.data?.items ?? [];

  return (
    <div className="page-x page-top mx-auto w-full max-w-content pb-16">
      <Link to="/help" className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink">
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        {t("help.back_to_help")}
      </Link>
      <div className="mt-3">
        <PageHeader title={info?.name ?? t("pages.help.title")} subtitle={info?.description} />
      </div>

      <div className="mt-6 rounded-card border border-line bg-surface p-4">
        <HelpSearchBox />
      </div>

      <div className="mt-6">
        {articles.isPending ? (
          <Skeleton className="h-56 w-full rounded-card" />
        ) : articles.isError ? (
          <ErrorState
            message={articles.error?.code === "not_found" ? t("help.category_missing") : articles.error?.message}
            onRetry={articles.refetch}
          />
        ) : rows.length ? (
          <ul className="divide-y divide-line rounded-card border border-line bg-surface">
            {rows.map((article) => (
              <li key={article.id}>
                <Link
                  to="/help/article/$slug"
                  params={{ slug: article.slug }}
                  className="block px-4 py-3.5 transition-colors duration-150 hover:bg-white/5"
                >
                  <span className="block text-sm font-medium text-ink">{article.title}</span>
                  {article.summary ? (
                    <span className="mt-0.5 block text-[13px] text-ink-muted">{article.summary}</span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title={t("help.home.no_popular")} message={t("help.category_empty")} />
        )}
      </div>
    </div>
  );
}

export default HelpCategoryPage;