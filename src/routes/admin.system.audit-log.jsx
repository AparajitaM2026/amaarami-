import { createFileRoute } from "@tanstack/react-router";
import { AuditLogPage } from "@/pages/admin/AuditLogPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/system/audit-log")({
  head: () => pageMeta(t("admin.nav.audit_log")),
  component: AuditLogPage,
});