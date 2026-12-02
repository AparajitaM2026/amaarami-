import { ModulePlaceholder } from "@/components/admin/ModulePlaceholder";
import { PageHeader } from "@/components/ui/PageHeader";
import { t } from "@/i18n";

/** Placeholder body shared by every admin module route. */
export function AdminModulePage({ titleKey }) {
  return (
    <div>
      <PageHeader title={t(titleKey)} />
      <div className="mt-6">
        <ModulePlaceholder />
      </div>
    </div>
  );
}

export default AdminModulePage;