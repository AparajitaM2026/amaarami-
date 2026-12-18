import { Link } from "@tanstack/react-router";
import { FileWarning, ScrollText } from "lucide-react";
import { Badge } from "@/components/ui/DsBadge";
import { LegalMarkdown } from "@/components/legal/LegalMarkdown";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { useCountry } from "@/hooks/useCountry";
import { useLegalDocument } from "@/hooks/useLegalDocuments";
import { formatLocal } from "@/domain/dates";
import { SELLS_PLANS } from "@/config/access";
import { LEGAL_DOC_TYPE } from "@/domain/enums";
import { t } from "@/i18n";

const PAID_ONLY = new Set(["billing", "refund"]);

/** /legal/:docType — the market's document for the requested type. */
export function LegalPage({ docType }) {
  const { country } = useCountry();
  // The documents apply everywhere; the market only picks a local version if one exists.
  const market = country || "GLOBAL";
  const known = LEGAL_DOC_TYPE.includes(docType);
  const query = useLegalDocument(known ? docType : null, market);

  const title = known ? t(`legal.types.${docType}`) : t("pages.legal.title");

  let body;
  if (!known) {
    body = (
      <EmptyState
        icon={FileWarning}
        title={t("legal.not_published_title")}
        message={t("legal.not_published_message")}
      />
    );
  } else if (query.isPending) {
    body = (
      <div className="space-y-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-4 w-full" />
        ))}
      </div>
    );
  } else if (query.isError) {
    body =
      query.error?.code === "not_found" ? (
        <EmptyState
          icon={ScrollText}
          title={t("legal.not_published_title")}
          message={t("legal.not_published_message")}
        />
      ) : (
        <ErrorState message={query.error?.message} onRetry={() => query.refetch()} />
      );
  } else {
    const document = query.data;
    const isDraft =
      document.is_draft === true ||
      !document.published_at ||
      String(document.version ?? "").startsWith("draft");
    body = (
      <>
        {isDraft ? (
          <div
            role="status"
            className="mb-6 flex items-start gap-3 rounded-field border border-warning/40 bg-warning/10 p-4 text-[13px] text-warning"
          >
            <FileWarning className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t("legal.draft_banner")}</span>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2 text-[12px] text-ink-subtle">
          {document.version ? <Badge>{t("legal.version", { version: document.version })}</Badge> : null}
          {document.market && document.market !== "GLOBAL" ? <span>{document.market}</span> : null}
          {document.published_at ? (
            <span>{t("legal.effective", { date: formatLocal(document.published_at, { locale: "en-GB", dateStyle: "long", timeStyle: null }) })}</span>
          ) : null}
        </div>

        <div className="mt-5">
          <LegalMarkdown>{document.body ?? ""}</LegalMarkdown>
        </div>
      </>
    );
  }

  return (
    <div className="page-x page-top mx-auto w-full max-w-3xl pb-16">
      <h1 className="font-display text-d3 font-semibold text-ink">{title}</h1>
      <p className="mt-2 text-sm text-ink-muted">{t("pages.legal.subtitle")}</p>
      <div className="mt-8">{body}</div>

      <nav aria-labelledby="other-policies" className="mt-14 border-t border-line pt-8">
        <h2 id="other-policies" className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-subtle">
          {t("legal.other_policies")}
        </h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {LEGAL_DOC_TYPE.filter((type) => type !== docType && !(!SELLS_PLANS && PAID_ONLY.has(type))).map((type) => (
            <li key={type}>
              <Link
                to="/legal/$docType"
                params={{ docType: type }}
                className="inline-flex rounded-full border border-line px-3.5 py-1.5 text-[13px] text-ink-muted transition-colors duration-150 hover:border-brand/60 hover:text-brand"
              >
                {t(`legal.types.${type}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

export default LegalPage;