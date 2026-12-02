import { Badge } from "@/components/ui/DsBadge";
import { Button } from "@/components/ui/DsButton";
import { Drawer } from "@/components/ui/DsDrawer";
import { STATUS_VARIANTS } from "@/components/admin/integrations/statusVariants";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { useAccess } from "@/hooks/useAccess";
import { integrationService } from "@/services/integrationService";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

const ROW = "flex items-start justify-between gap-4 border-b border-line/60 py-2.5 last:border-0";
const KEY = "text-[12px] uppercase tracking-[0.06em] text-ink-subtle";

export function IntegrationEventDrawer({ event, open, onOpenChange }) {
  const access = useAccess();
  const replay = useServiceMutation(integrationService.replay, {
    successMessageKey: "admin.integration_page.replayed",
    invalidateKeys: [["admin", "integration-events"]],
  });

  const handleReplay = async () => {
    await replay.mutateAsync(event.id);
    onOpenChange(false);
  };

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={event?.event_type ?? ""}
      description={event ? formatLocal(event.created_date) : undefined}
      footer={
        access.can("integration_events", "edit") ? (
          <Button size="sm" loading={replay.isPending} onClick={handleReplay}>
            {t("admin.integration_page.replay")}
          </Button>
        ) : null
      }
    >
      {event ? (
        <div className="space-y-4 text-sm">
          <div>
            <div className={ROW}>
              <span className={KEY}>{t("admin.integration_page.status")}</span>
              <Badge variant={STATUS_VARIANTS[event.processing_status] ?? "neutral"}>
                {event.processing_status}
              </Badge>
            </div>
            <div className={ROW}>
              <span className={KEY}>{t("admin.integration_page.signature")}</span>
              <Badge variant={event.is_signature_valid ? "success" : "danger"}>
                {event.is_signature_valid
                  ? t("admin.integration_page.valid")
                  : t("admin.integration_page.invalid")}
              </Badge>
            </div>
            <div className={ROW}>
              <span className={KEY}>{t("admin.integration_page.provider")}</span>
              <span className="font-mono text-[13px]">{event.provider}</span>
            </div>
            <div className={ROW}>
              <span className={KEY}>{t("admin.integration_page.capability")}</span>
              <span className="font-mono text-[13px]">{event.capability ?? "—"}</span>
            </div>
            <div className={ROW}>
              <span className={KEY}>{t("admin.integration_page.external_id")}</span>
              <span className="break-all font-mono text-[12px]">{event.external_id}</span>
            </div>
            <div className={ROW}>
              <span className={KEY}>{t("admin.integration_page.processed_at")}</span>
              <span className="text-[13px]">
                {event.processed_at ? formatLocal(event.processed_at) : "—"}
              </span>
            </div>
            {event.error_message ? (
              <div className={ROW}>
                <span className={KEY}>{t("admin.integration_page.error")}</span>
                <span className="text-end text-[13px] text-danger">{event.error_message}</span>
              </div>
            ) : null}
          </div>

          <div>
            <p className={KEY}>{t("admin.integration_page.payload")}</p>
            <pre className="mt-2 max-h-80 overflow-auto rounded-card border border-line bg-background p-3 font-mono text-[12px] leading-relaxed text-ink-muted">
              {JSON.stringify(event.payload ?? {}, null, 2)}
            </pre>
          </div>
        </div>
      ) : null}
    </Drawer>
  );
}

export default IntegrationEventDrawer;