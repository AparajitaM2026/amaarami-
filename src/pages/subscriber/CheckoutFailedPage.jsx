import { Link, useParams } from "@tanstack/react-router";
import { XCircle } from "lucide-react";
import { t } from "@/i18n";

/** /checkout/:planPriceId/failed — the retry page after a declined payment. */
export function CheckoutFailedPage() {
  const { planPriceId } = useParams({ strict: false });

  return (
    <div className="page-x page-top mx-auto w-full max-w-xl pb-16 text-center">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-danger/15 text-danger">
        <XCircle className="h-7 w-7" aria-hidden="true" />
      </span>
      <h1 className="mt-4 font-display text-d3 font-semibold text-ink">
        {t("billing.failed.title")}
      </h1>
      <p className="mt-2 text-sm text-ink-muted sm:text-base">{t("billing.failed.body")}</p>
      <div className="mt-6">
        <Link
          to="/checkout/$planPriceId"
          params={{ planPriceId }}
          className="inline-flex h-11 items-center rounded-field bg-brand px-5 text-sm font-medium text-brand-on"
        >
          {t("billing.failed.retry")}
        </Link>
      </div>
      <p className="mt-4 text-sm">
        <Link to="/plans" className="text-ink-muted underline underline-offset-4 hover:text-ink">
          {t("billing.invoice.back")}
        </Link>
      </p>
    </div>
  );
}

export default CheckoutFailedPage;