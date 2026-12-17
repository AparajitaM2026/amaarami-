import { PageHeader } from "@/components/ui/PageHeader";
import { GenresTab } from "@/components/catalogue/reference/GenresTab";
import { t } from "@/i18n";

/** /admin/content/genres-tags — genres and their order. */
export function GenresTagsPage() {
  return (
    <div>
      <PageHeader title={t("admin.nav.genres_tags")} subtitle={t("catalogue.reference.subtitle")} />
      <div className="mt-6">
        <GenresTab />
      </div>
    </div>
  );
}

export default GenresTagsPage;