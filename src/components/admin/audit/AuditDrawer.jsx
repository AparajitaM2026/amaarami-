import { Badge } from "@/components/ui/DsBadge";
import { Drawer } from "@/components/ui/DsDrawer";
import { JsonDiff } from "@/components/admin/audit/JsonDiff";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

const ROW = "flex items-start justify-between gap-4 border-b border-line/60 py-2.5 last:border-0";
const KEY = "text-[12px] uppercase tracking-[0.06em] text-ink-subtle";

/** One audit entry, read-only: what changed, from which values to which. */
export function AuditDrawer({ entry, open, onOpenChange }) {
  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={entry?.action ?? ""}
      description={entry ? formatLocal(entry.occurred_at) : undefined}
    >
      {entry ? (
        <div className="space-y-4 text-sm">
          <div>
            <div className={ROW}>
              <span className={KEY}>{t("admin.audit_page.actor")}</span>
              <span className="break-all font-mono text-[12px]">{entry.actor_user_id || "—"}</span>
            </div>
            <div className={ROW}>
              <span className={KEY}>{t("admin.audit_page.role")}</span>
              <Badge>{entry.actor_role || "—"}</Badge>
            </div>
            <div className={ROW}>
              <span className={KEY}>{t("admin.audit_page.entity")}</span>
              <span className="font-mono text-[13px]">
                {entry.entity_type || "—"} {entry.entity_id ? `· ${entry.entity_id}` : ""}
              </span>
            </div>
            <div className={ROW}>
              <span className={KEY}>{t("admin.audit_page.ip")}</span>
              <span className="font-mono text-[12px]">{entry.ip || "—"}</span>
            </div>
          </div>

          <div>
            <p className={KEY}>{t("admin.audit_page.changes")}</p>
            <div className="mt-2">
              <JsonDiff before={entry.before} after={entry.after} />
            </div>
          </div>
        </div>
      ) : null}
    </Drawer>
  );
}

export default AuditDrawer;