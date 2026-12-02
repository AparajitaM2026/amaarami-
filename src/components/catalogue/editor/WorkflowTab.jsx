import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/DsButton";
import { Input, Textarea } from "@/components/ui/DsFields";
import { Badge } from "@/components/ui/DsBadge";
import { Modal } from "@/components/ui/DsModal";
import { Tooltip } from "@/components/ui/DsTooltip";
import { ContentStatusPill } from "@/components/catalogue/ContentStatusPill";
import { ReadinessPanel } from "@/components/catalogue/editor/ReadinessPanel";
import { useAccess } from "@/hooks/useAccess";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { catalogueService } from "@/services/catalogueService";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

const formatWhen = (value) => formatLocal(value);

/** Readiness checklist, the status buttons and the change history. */
export function WorkflowTab({ title }) {
  const access = useAccess();
  const module = title.type_module ?? "titles";
  const [pending, setPending] = useState(null);
  const [comment, setComment] = useState("");
  const [publishAt, setPublishAt] = useState("");

  const change = useServiceMutation(catalogueService.changeStatus, {
    successMessageKey: "catalogue.workflow.changed",
    invalidateKeys: [
      ["catalogue", "title", title.id],
      ["catalogue", "titles"],
      ["catalogue", "publishing-queue"],
    ],
  });

  const readiness = title.readiness ?? [];
  const transitions = title.transitions ?? [];
  const history = title.history ?? [];

  const missingLabels = (stage) =>
    readiness
      .filter((check) => check.stage === stage && !check.ok)
      .map((check) => t(`catalogue.check.${check.key}`));

  const publishMissing = missingLabels("publish");
  const reviewMissing = missingLabels("review");
  const blockersFor = (toStatus) => {
    if (toStatus === "published" || toStatus === "scheduled") return publishMissing;
    if (toStatus === "in_review") return reviewMissing;
    return [];
  };

  const submit = async () => {
    await change.mutateAsync({
      id: title.id,
      to_status: pending.to_status,
      comment,
      ...(publishAt ? { publish_at: new Date(publishAt).toISOString() } : {}),
    });
    setPending(null);
    setComment("");
    setPublishAt("");
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="rounded-card border-line bg-surface p-4">
        <h3 className="mb-3 font-display text-sm font-semibold text-ink">
          {t("catalogue.workflow.readiness")}
        </h3>
        <ReadinessPanel checklist={readiness} />
      </Card>

      <Card className="rounded-card border-line bg-surface p-4">
        <h3 className="mb-1 font-display text-sm font-semibold text-ink">
          {t("catalogue.workflow.status")}
        </h3>
        <div className="mb-3 flex items-center gap-2">
          <ContentStatusPill status={title.status} />
          <span className="text-[12px] text-ink-subtle">{t("catalogue.workflow.current")}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {transitions.length === 0 ? (
            <p className="text-[13px] text-ink-subtle">{t("catalogue.workflow.no_transitions")}</p>
          ) : (
            transitions.map((transition) => {
              const blockers = blockersFor(transition.to_status);
              const hint = blockers.length
                ? t(
                    transition.to_status === "in_review"
                      ? "catalogue.workflow.review_blocked"
                      : "catalogue.workflow.publish_blocked",
                    { items: blockers.join(", ") },
                  )
                : "";
              const button = (
                <Button
                  size="sm"
                  variant={transition.to_status === "draft" ? "secondary" : "primary"}
                  disabled={!access.can(module, transition.action) || blockers.length > 0}
                  onClick={() => {
                    setPending(transition);
                    setComment("");
                    setPublishAt("");
                  }}
                >
                  {t(`catalogue.action.to_${transition.to_status}`)}
                </Button>
              );
              if (!hint) return <span key={transition.to_status}>{button}</span>;
              return (
                <Tooltip key={transition.to_status} content={hint}>
                  <span tabIndex={0} className="inline-block">
                    {button}
                  </span>
                </Tooltip>
              );
            })
          )}
        </div>
        {publishMissing.length ? (
          <p className="mt-3 text-[12px] text-ink-subtle">
            {t("catalogue.workflow.publish_blocked", { items: publishMissing.join(", ") })}
          </p>
        ) : null}
      </Card>

      <Card className="rounded-card border-line bg-surface p-4 lg:col-span-2">
        <h3 className="mb-3 font-display text-sm font-semibold text-ink">
          {t("catalogue.workflow.history")}
        </h3>
        {history.length === 0 ? (
          <p className="text-[13px] text-ink-subtle">{t("catalogue.workflow.no_history")}</p>
        ) : (
          <ul className="divide-y divide-line">
            {history.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center gap-2 py-2">
                <Badge variant="neutral">{t(`catalogue.status.${row.to_status}`)}</Badge>
                <span className="text-[13px] text-ink">{row.actor_name || row.changed_by}</span>
                <span className="text-[12px] text-ink-subtle">{formatWhen(row.created_date)}</span>
                {row.comment ? (
                  <span className="w-full text-[12px] text-ink-muted">“{row.comment}”</span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Modal
        open={Boolean(pending)}
        onOpenChange={(open) => !open && setPending(null)}
        title={t("catalogue.workflow.confirm_title", {
          status: pending ? t(`catalogue.status.${pending.to_status}`) : "",
        })}
        footer={
          <>
            <Button variant="ghost" onClick={() => setPending(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              onClick={submit}
              loading={change.isPending}
              disabled={pending?.requires_comment && !comment.trim()}
            >
              {t("common.confirm")}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-[13px] text-ink-muted">
              {pending?.requires_comment
                ? t("catalogue.workflow.comment_required")
                : t("catalogue.workflow.comment")}
            </span>
            <Textarea
              rows={3}
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              maxLength={1000}
            />
          </label>
          {pending?.needs_future_publish_at ? (
            <label className="block space-y-1.5">
              <span className="text-[13px] text-ink-muted">{t("catalogue.title.publish_at")}</span>
              <Input
                type="datetime-local"
                value={publishAt}
                onChange={(event) => setPublishAt(event.target.value)}
              />
            </label>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}

export default WorkflowTab;