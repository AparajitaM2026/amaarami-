import { Badge } from "@/components/ui/DsBadge";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

const day = (value) => (value ? formatLocal(value, { dateStyle: "long", timeStyle: "short" }) : "—");

function Row({ label, children }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/50 py-2 last:border-0">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-ink">{children}</dd>
    </div>
  );
}

/** Overview: who the account belongs to. */
export function OverviewPanel({ data }) {
  return (
    <dl className="max-w-2xl">
      <Row label={t("subscribers.detail.account_id")}>{data.account.id}</Row>
      <Row label={t("subscribers.col.country")}>{data.account.country || "—"}</Row>
      <Row label={t("subscribers.col.account")}>
        <Badge variant={data.account.status === "suspended" ? "danger" : "success"}>
          {t(`subscribers.account.${data.account.status}`)}
        </Badge>
      </Row>
      <Row label={t("subscribers.col.created")}>{day(data.account.created_date)}</Row>
      <Row label={t("subscribers.col.last_sign_in")}>{day(data.user.last_sign_in)}</Row>
      <Row label={t("subscribers.detail.user_id")}>{data.user.id || "—"}</Row>
    </dl>
  );
}

/** Profiles on the account. */
export function ProfilesPanel({ profiles = [] }) {
  if (!profiles.length) return <p className="text-ink-muted">{t("subscribers.detail.no_profiles")}</p>;
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {profiles.map((row) => (
        <li key={row.id} className="rounded-field border border-line bg-surface p-3">
          <div className="flex items-center gap-2 font-medium text-ink">
            {row.name}
            {row.is_kids ? <Badge variant="info">{t("profiles.kids")}</Badge> : null}
          </div>
          <p className="mt-1 text-[12px] text-ink-muted">
            {row.ui_language} · {day(row.created_date)}
          </p>
        </li>
      ))}
    </ul>
  );
}

/** Data requests raised by the account holder. */
export function DataRequestsPanel({ requests = [] }) {
  if (!requests.length) return <p className="text-ink-muted">{t("subscribers.detail.no_requests")}</p>;
  return (
    <ul className="divide-y divide-line/60">
      {requests.map((row) => (
        <li key={row.id} className="flex items-center justify-between gap-3 py-2.5">
          <div>
            <p className="text-ink">{t(`account.privacy.types.${row.request_type}`)}</p>
            <p className="text-[12px] text-ink-muted">
              {t("subscribers.detail.due")}: {day(row.due_at)}
            </p>
          </div>
          <Badge variant={row.status === "completed" ? "success" : "warning"}>{t(`account.privacy.status.${row.status}`)}</Badge>
        </li>
      ))}
    </ul>
  );
}

export default OverviewPanel;