import { Badge } from "@/components/ui/DsBadge";
import { Drawer } from "@/components/ui/DsDrawer";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

const ROW = "flex items-start justify-between gap-4 border-b border-line/60 py-2.5 last:border-0";
const KEY = "text-[12px] uppercase tracking-[0.06em] text-ink-subtle";

/** One simulated message: its subject, its body, and who it went to. */
export function MessageDrawer({ message, open, onOpenChange }) {
  const payload = message?.payload ?? {};

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={payload.subject || message?.template_code || t("admin.mailbox_page.no_subject")}
      description={message ? `${message.channel} · ${message.recipient}` : undefined}
    >
      {message ? (
        <div className="space-y-4 text-sm">
          <div>
            <div className={ROW}>
              <span className={KEY}>{t("admin.mailbox_page.time")}</span>
              <span className="text-[13px]">{formatLocal(message.created_date)}</span>
            </div>
            <div className={ROW}>
              <span className={KEY}>{t("admin.mailbox_page.status")}</span>
              <Badge variant={message.status === "failed" ? "danger" : "info"}>
                {message.status}
              </Badge>
            </div>
            <div className={ROW}>
              <span className={KEY}>{t("admin.mailbox_page.provider")}</span>
              <span className="font-mono text-[12px]">{message.provider || "—"}</span>
            </div>
            <div className={ROW}>
              <span className={KEY}>{t("admin.mailbox_page.template")}</span>
              <span className="font-mono text-[12px]">{message.template_code || "—"}</span>
            </div>
          </div>

          <div>
            <p className={KEY}>{t("admin.mailbox_page.body")}</p>
            <p className="mt-2 whitespace-pre-wrap rounded-card border border-line bg-background p-3 text-[13px] leading-relaxed text-ink-muted">
              {payload.body || t("admin.mailbox_page.no_body")}
            </p>
          </div>
        </div>
      ) : null}
    </Drawer>
  );
}

export default MessageDrawer;