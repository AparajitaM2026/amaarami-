import { PageHeader } from "@/components/ui/PageHeader";
import { ModuleForbidden } from "@/components/admin/NoAccessPage";
import { TemplatesPanel } from "@/components/admin/notifications/TemplatesPanel";
import { useAccess } from "@/hooks/useAccess";
import { t } from "@/i18n";

/** /admin/engagement/templates — the Templates tab on its own URL. */
export function TemplatesPage() {
  const access = useAccess();
  return (
    <div className="space-y-5">
      <PageHeader title={t("adminNotif.tab.templates")} subtitle={t("adminNotif.template.hint")} />
      {access.can("templates", "view") ? <TemplatesPanel /> : <ModuleForbidden module="templates" />}
    </div>
  );
}

export default TemplatesPage;