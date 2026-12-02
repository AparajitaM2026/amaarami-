import { Link } from "@tanstack/react-router";
import { ChevronLeft, MessageSquare } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { ArticleBody } from "@/components/help/ArticleBody";
import { HelpfulnessVote } from "@/components/help/HelpfulnessVote";
import { useHelpArticle } from "@/hooks/useHelp";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

export function HelpArticlePage({ slug }) {
  const query = useHelpArticle(slug);
  const article = query.data?.article;
  const category = query.data?.category;
  const related = query.data?.related ?? [];

  if (query.isPending) return <div className="page-x page-top mx-auto max-w-content"><Skeleton className="h-72 w-full rounded-card" /></div>;
  if (query.isError)
    return (
      <div className="page-x page-top mx-auto max-w-content">
        <ErrorState
          message={query.error?.code === "not_found" ? t("help.article_missing") : query.error?.message}
          onRetry={query.refetch}
        />
      </div>
    );

  return (
    <div className="page-x page-top mx-auto w-full max-w-content pb-16">
      <Link
        to={category ? "/help/$category" : "/help"}
        params={category ? { category: category.slug } : {}}
        className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        {category ? category.name : t("help.back_to_help")}
      </Link>

      <div className="mt-3">
        <PageHeader title={article.title} subtitle={article.summary} />
      </div>

      <article className="mt-5 max-w-3xl">
        <ArticleBody markdown={article.body} />
        <HelpfulnessVote slug={article.slug} />
        {article.updated_at ? (
          <p className="mt-4 text-[12px] text-ink-subtle">
            {t("help.updated", { date: formatLocal(article.updated_at, { dateStyle: "medium", timeStyle: null }) })}
          </p>
        ) : null}
      </article>

      {related.length ? (
        <section className="mt-8">
          <h2 className="font-display text-[18px] font-semibold text-ink">{t("help.related")}</h2>
          <ul className="mt-3 divide-y divide-line rounded-card border border-line bg-surface">
            {related.map((row) => (
              <li key={row.id}>
                <Link
                  to="/help/article/$slug"
                  params={{ slug: row.slug }}
                  className="block px-4 py-3 text-sm text-ink transition-colors hover:bg-white/5"
                >
                  {row.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-8 rounded-card border border-line bg-surface p-5">
        <h2 className="font-display text-[18px] font-semibold text-ink">{t("help.home.contact_title")}</h2>
        <p className="mt-1 text-sm text-ink-muted">{t("help.article.contact_body")}</p>
        <Link
          to="/help/contact"
          className="mt-4 inline-flex h-9 items-center gap-2 rounded-field bg-brand px-3 text-sm font-medium text-brand-on transition-colors hover:bg-brand-hover"
        >
          <MessageSquare className="h-4 w-4" aria-hidden="true" />
          {t("help.contact.title")}
        </Link>
      </section>
    </div>
  );
}

export default HelpArticlePage;