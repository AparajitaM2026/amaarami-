import { AlertTriangle, ChevronRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { t } from "@/i18n";

const ALERTS = [
  { key: "past_due", path: "/admin/monetisation/subscriptions" },
  { key: "grace", path: "/admin/monetisation/subscriptions" },
  { key: "licences_expiring", path: "/admin/content/rights" },
  { key: "unlicensed_published", path: "/admin/content/rights" },
  { key: "failed_events", path: "/admin/system/integration-events" },
  { key: "data_requests_due", path: "/admin/subscribers/data-requests" },
];

/** The dashboard's alert list; each row links to the page that fixes it. */
export function AlertsPanel({ alerts = {} }) {
  const rows = ALERTS.map((entry) => ({ ...entry, count: Number(alerts[entry.key] ?? 0) })).filter(
    (entry) => entry.count > 0,
  );

  return (
    <section className="rounded-card border border-line bg-surface p-5">
      <h2 className="flex items-center gap-2 font-display text-[16px] font-semibold text-ink">
        <AlertTriangle className="h-4 w-4 text-warning" aria-hidden="true" />
        {t("dashboard.alerts.title")}
      </h2>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-ink-muted">{t("dashboard.alerts.none")}</p>
      ) : (
        <ul className="mt-3 divide-y divide-line/60">
          {rows.map((row) => (
            <li key={row.key}>
              <Link
                to={row.path}
                className="flex items-center justify-between gap-3 py-2.5 text-sm text-ink hover:text-brand"
              >
                <span>{t(`dashboard.alerts.${row.key}`, { count: row.count })}</span>
                <span className="flex items-center gap-1.5 text-ink-muted">
                  {row.count}
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default AlertsPanel;