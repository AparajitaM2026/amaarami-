import { PageHeader } from "@/components/ui/PageHeader";
import { TabPanel, Tabs } from "@/components/ui/DsTabs";
import { GenresTab } from "@/components/catalogue/reference/GenresTab";
import { TagsTab } from "@/components/catalogue/reference/TagsTab";
import { LanguagesTab } from "@/components/catalogue/reference/LanguagesTab";
import { t } from "@/i18n";

/** /admin/content/genres-tags — genres, tags and languages. */
export function GenresTagsPage() {
  return (
    <div>
      <PageHeader title={t("admin.nav.genres_tags")} subtitle={t("catalogue.reference.subtitle")} />
      <div className="mt-6">
        <Tabs
          defaultValue="genres"
          items={[
            { value: "genres", label: t("catalogue.reference.tab_genres") },
            { value: "tags", label: t("catalogue.reference.tab_tags") },
            { value: "languages", label: t("catalogue.reference.tab_languages") },
          ]}
        >
          <TabPanel value="genres">
            <GenresTab />
          </TabPanel>
          <TabPanel value="tags">
            <TagsTab />
          </TabPanel>
          <TabPanel value="languages">
            <LanguagesTab />
          </TabPanel>
        </Tabs>
      </div>
    </div>
  );
}

export default GenresTagsPage;