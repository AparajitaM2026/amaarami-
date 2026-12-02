import { Link } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

const Row = ({ label, value }) => (
  <div className="flex items-baseline justify-between gap-3 py-1.5">
    <span className="text-[12px] uppercase tracking-[0.06em] text-ink-subtle">{label}</span>
    <span className="text-end text-[13px] text-ink">{value || "—"}</span>
  </div>
);

/** What support needs to know before answering: who, which plan, what failed. */
export function TicketContextPanel({ ticket, subscriber }) {
  const context = ticket?.context ?? {};
  const account = subscriber?.account;
  const subscription = subscriber?.subscription;
  const when = context.last_error_at
    ? formatLocal(context.last_error_at, { dateStyle: "medium", timeStyle: "short" })
    : "";

  return (
    <section className="rounded-card border border-line bg-surface p-4">
      <h2 className="font-display text-[16px] font-semibold text-ink">
        {t("adminSupport.detail.context")}
      </h2>
      <div className="mt-2 divide-y divide-line/60">
        <Row
          label={t("adminSupport.detail.account")}
          value={
            ticket?.account_id ? (
              <Link
                to="/admin/subscribers/subscribers/$accountId"
                params={{ accountId: ticket.account_id }}
                className="inline-flex items-center gap-1 text-brand underline underline-offset-4"
              >
                {t("adminSupport.detail.open_account")}
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : (
              t("adminSupport.detail.no_account")
            )
          }
        />
        <Row label={t("adminSupport.detail.plan")} value={context.plan || subscription?.plan_name} />
        <Row label={t("adminSupport.detail.market")} value={context.market || account?.market_code} />
        <Row label={t("adminSupport.detail.country")} value={context.country || account?.country} />
        <Row
          label={t("adminSupport.detail.device")}
          value={[context.device_name, context.device_type].filter(Boolean).join(" · ")}
        />
        <Row
          label={t("adminSupport.detail.last_error")}
          value={
            context.last_error_code
              ? `${context.last_error_code}${when ? ` · ${when}` : ""}`
              : t("adminSupport.detail.none")
          }
        />
        {context.last_error_title ? (
          <Row label={t("adminSupport.detail.last_error_title")} value={context.last_error_title} />
        ) : null}
      </div>
    </section>
  );
}

export default TicketContextPanel;