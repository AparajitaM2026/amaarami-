import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/DsFields";
import { Spinner } from "@/components/ui/DsSkeleton";
import { useHelpSearch } from "@/hooks/useHelp";
import { useAuth } from "@/lib/AuthContext";
import { RequestTitleForm } from "@/components/help/RequestTitleForm";
import { t } from "@/i18n";

/** Search box plus live results. Empty results offer a title request (signed in). */
export function HelpSearchBox({ placeholder, autoFocus = false, onNavigate }) {
  const [query, setQuery] = useState("");
  const { isAuthenticated } = useAuth();
  const search = useHelpSearch(query);
  const trimmed = query.trim();
  const rows = search.data?.items ?? [];

  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
        <Input
          type="search"
          value={query}
          autoFocus={autoFocus}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={placeholder ?? t("help.search_placeholder")}
          aria-label={t("help.search_placeholder")}
          className="h-12 ps-10"
        />
      </div>

      {trimmed.length > 0 ? (
        <div className="mt-3 rounded-card border border-line bg-surface">
          {search.isPending ? (
            <div className="flex items-center gap-2 px-4 py-4 text-sm text-ink-muted">
              <Spinner size={16} /> {t("common.loading")}
            </div>
          ) : search.isError ? (
            <p className="px-4 py-4 text-sm text-danger">{search.error?.message}</p>
          ) : rows.length ? (
            <ul className="divide-y divide-line">
              {rows.map((article) => (
                <li key={article.id}>
                  <Link
                    to="/help/article/$slug"
                    params={{ slug: article.slug }}
                    onClick={onNavigate}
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
            <div className="px-4 py-5">
              <p className="text-sm text-ink">{t("help.search_empty")}</p>
              {isAuthenticated ? (
                <div className="mt-3">
                  <p className="mb-2 text-[13px] text-ink-muted">{t("help.requests.empty_prompt")}</p>
                  <RequestTitleForm />
                </div>
              ) : (
                <Link to="/login" className="mt-2 inline-block text-sm font-medium text-brand hover:underline">
                  {t("help.requests.sign_in")}
                </Link>
              )}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

export default HelpSearchBox;