import { CheckCircle2, XCircle } from "lucide-react";
import { t } from "@/i18n";

/**
 * The readiness checklist, split into the two gates: review needs the first
 * group only, publishing needs both.
 */
export function ReadinessPanel({ checklist = [] }) {
  const review = checklist.filter((row) => row.stage === "review");
  const publish = checklist.filter((row) => row.stage === "publish");

  return (
    <div className="space-y-5">
      <p className="text-[12px] text-ink-subtle">{t("catalogue.workflow.readiness_help")}</p>
      <Group title={t("catalogue.workflow.readiness")} rows={review} />
      <Group title={t("catalogue.workflow.needed_publish")} rows={publish} />
    </div>
  );
}

function Group({ title, rows }) {
  return (
    <section>
      <h4 className="mb-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-subtle">
        {title}
      </h4>
      <ul className="space-y-2">
        {rows.map((check) => (
          <li key={check.key} className="flex items-start gap-2 text-[13px]">
            {check.ok ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
            ) : (
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
            )}
            <span className={check.ok ? "text-ink-muted" : "text-ink"}>
              {t(`catalogue.check.${check.key}`)}
              {check.ok ? null : (
                <span className="block text-[12px] text-ink-subtle">
                  {t(`catalogue.check_hint.${check.key}`)}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default ReadinessPanel;