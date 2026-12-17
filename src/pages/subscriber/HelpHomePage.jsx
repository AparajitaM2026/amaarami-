import { Link } from "@tanstack/react-router";
import {
  CreditCard,
  FileText,
  LifeBuoy,
  MessageSquare,
  MonitorPlay,
  ShoppingBag,
  User,
  Wifi,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { HelpSearchBox } from "@/components/help/HelpSearchBox";
import { RequestTitleForm } from "@/components/help/RequestTitleForm";
import { useHelpHome } from "@/hooks/useHelp";
import { useAuth } from "@/lib/AuthContext";
import { t } from "@/i18n";

const ICONS = {
  playback: MonitorPlay,
  billing: CreditCard,
  account: User,
  content: ShoppingBag,
  technical: Wifi,
  other: FileText,
};

export function HelpHomePage() {
  const home = useHelpHome();
  const { isAuthenticated } = useAuth();
  const categories = home.data?.categories ?? [];
  const popular = home.data?.popular ?? [];

  return (
    <div className="page-x page-top mx-auto w-full max-w-content pb-16">
      <PageHeader title={t("pages.help.title")} subtitle={t("help.home.subtitle")} />

      <div className="mt-6 rounded-card border border-line bg-surface p-4 sm:p-6">
        <HelpSearchBox />
      </div>

      {home.isPending ? (
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((key) => (
            <Skeleton key={key} className="h-28 w-full rounded-card" />
          ))}
        </div>
      ) : home.isError ? (
        <div className="mt-8">
          <ErrorState message={home.error?.message} onRetry={home.refetch} />
        </div>
      ) : (
        <>
          <section aria-label={t("help.home.categories")} className="mt-8">
            <h2 className="font-display text-[20px] font-semibold text-ink">{t("help.home.categories")}</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((category) => {
                const Icon = ICONS[category.icon] ?? LifeBuoy;
                return (
                  <Link
                    key={category.id}
                    to="/help/$category"
                    params={{ category: category.slug }}
                    className="group rounded-card border border-line bg-surface p-4 transition-colors duration-150 hover:border-white/25 hover:bg-surface-elevated"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand/15 text-brand">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="mt-3 block font-display text-[16px] font-semibold text-ink">{category.name}</span>
                    <span className="mt-1 block text-[13px] text-ink-muted clamp-2">{category.description}</span>
                    <span className="mt-2 block text-[12px] text-ink-subtle">
                      {Number.isFinite(Number(category.article_count)) ? `${category.article_count} ${Number(category.article_count) === 1 ? "article" : "articles"}` : "Browse topics"}
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>

          <section aria-label={t("help.home.popular")} className="mt-8">
            <h2 className="font-display text-[20px] font-semibold text-ink">{t("help.home.popular")}</h2>
            {popular.length ? (
              <ul className="mt-3 divide-y divide-line rounded-card border border-line bg-surface">
                {popular.map((article) => (
                  <li key={article.id}>
                    <Link
                      to="/help/article/$slug"
                      params={{ slug: article.slug }}
                      className="block px-4 py-3 transition-colors duration-150 hover:bg-white/5"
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
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {[
                  {
                    q: "Do I need an account?",
                    a: "Not to watch. A free account lets you save titles to My List, resume films and create up to 5 profiles, including Kids profiles. Choose Sign up and verify your email with the 6-digit code.",
                  },
                  {
                    q: "Is AmaarAmi free to watch?",
                    a: "Yes. Bengali films, web series, shorts and live channels on AmaarAmi are free to watch, supported by advertising. You can watch without an account; sign in to keep My List and carry on where you left off.",
                  },
                  {
                    q: "Which devices and browsers are supported?",
                    a: "AmaarAmi works on modern desktop and mobile browsers (Chrome, Safari, Edge, Firefox) as well as installable PWA mode on Android, iOS, Windows, and macOS.",
                  },
                  {
                    q: "How do Parental Controls and Kids profiles work?",
                    a: "Under Profiles, mark a profile as Kids or set a maturity rating limit and optional 4-digit PIN to restrict mature titles.",
                  },
                ].map((faq) => (
                  <div key={faq.q} className="rounded-card border border-line bg-surface p-4">
                    <h3 className="font-display text-[15px] font-semibold text-ink">{faq.q}</h3>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-ink-muted">{faq.a}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <section className="rounded-card border border-line bg-surface p-5">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand/15 text-brand">
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2 className="mt-3 font-display text-[18px] font-semibold text-ink">{t("help.home.contact_title")}</h2>
          <p className="mt-1 text-sm text-ink-muted">{t("help.home.contact_body")}</p>
          <Link
            to="/help/contact"
            className="mt-4 inline-flex h-9 items-center rounded-field bg-brand px-3 text-sm font-medium text-brand-on transition-colors hover:bg-brand-hover"
          >
            {t("help.contact.title")}
          </Link>
        </section>

        {isAuthenticated ? (
          <section className="rounded-card border border-line bg-surface p-5">
            <h2 className="font-display text-[18px] font-semibold text-ink">{t("help.requests.title")}</h2>
            <p className="mt-1 mb-3 text-sm text-ink-muted">{t("help.requests.body")}</p>
            <RequestTitleForm />
          </section>
        ) : null}
      </div>
    </div>
  );
}

export default HelpHomePage;