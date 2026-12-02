import { useState } from "react";
import { Link, useParams } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { TabPanel, Tabs } from "@/components/ui/DsTabs";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { ErrorState } from "@/components/ui/States";
import { Modal } from "@/components/ui/DsModal";
import { Button } from "@/components/ui/DsButton";
import { hasUnsavedChanges } from "@/lib/unsavedChanges";
import { ContentStatusPill } from "@/components/catalogue/ContentStatusPill";
import { availabilityLabel } from "@/components/catalogue/AvailabilityLabel";
import { DetailsTab } from "@/components/catalogue/editor/DetailsTab";
import { LocalizationTab } from "@/components/catalogue/editor/LocalizationTab";
import { GenresTagsTab } from "@/components/catalogue/editor/GenresTagsTab";
import { CastCrewTab } from "@/components/catalogue/editor/CastCrewTab";
import { AvailabilityTab } from "@/components/catalogue/editor/AvailabilityTab";
import { SeasonsTab } from "@/components/catalogue/editor/SeasonsTab";
import { WorkflowTab } from "@/components/catalogue/editor/WorkflowTab";
import { ArtworkTab } from "@/components/catalogue/editor/ArtworkTab";
import { VideoTab } from "@/components/catalogue/video/VideoTab";
import { RightsTab } from "@/components/catalogue/editor/RightsTab";
import { useTitle } from "@/hooks/useCatalogueTitles";
import { useAccess } from "@/hooks/useAccess";
import { TITLE_MODULE, TITLE_TYPE } from "@/domain/enums";
import { t } from "@/i18n";

/** /admin/content/titles/:id and /admin/content/series/:id */
export function TitleEditorPage() {
  const { titleId } = useParams({ strict: false });
  const query = useTitle(titleId);
  const access = useAccess();

  const [activeTab, setActiveTab] = useState("details");
  const [pendingTab, setPendingTab] = useState(null);

  // A tab that holds unsubmitted edits (cast and crew) asks before it is left.
  const changeTab = (next) => {
    if (hasUnsavedChanges()) {
      setPendingTab(next);
      return;
    }
    setActiveTab(next);
  };

  if (query.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (query.isError) {
    return <ErrorState message={query.error?.message} onRetry={() => query.refetch()} />;
  }

  const title = query.data;
  const isSeries = title.type === TITLE_TYPE[1];
  const module = title.type_module ?? TITLE_MODULE[title.type] ?? "titles";
  const canEdit = access.can(module, "edit");
  const listPath = isSeries ? "/admin/content/series" : "/admin/content/titles";

  const displayName =
    title.localizations?.find((row) => row.language_code === "en")?.name || title.original_title;

  const items = [
    { value: "details", label: t("catalogue.tabs.details") },
    { value: "localization", label: t("catalogue.tabs.localization") },
    { value: "genres", label: t("catalogue.tabs.genres") },
    { value: "cast", label: t("catalogue.tabs.cast") },
    ...(isSeries ? [{ value: "seasons", label: t("catalogue.tabs.seasons") }] : []),
    { value: "availability", label: t("catalogue.tabs.availability") },
    { value: "artwork", label: t("catalogue.tabs.artwork") },
    { value: "video", label: t("catalogue.tabs.video") },
    { value: "rights", label: t("catalogue.tabs.rights") },
    { value: "workflow", label: t("catalogue.tabs.workflow") },
  ];

  return (
    <div>
      <Link
        to={listPath}
        className="mb-4 inline-flex items-center gap-1.5 text-[13px] text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t(isSeries ? "admin.nav.series" : "admin.nav.titles")}
      </Link>

      <PageHeader
        title={displayName || t("catalogue.title.untitled")}
        subtitle={`${isSeries ? t("catalogue.type.series") : t("catalogue.type.movie")} · ${availabilityLabel(
          title.territory_mode,
          title.territories,
        )}`}
        actions={<ContentStatusPill status={title.status} />}
      />

      <div className="mt-6">
        <Tabs value={activeTab} onValueChange={changeTab} items={items}>
          <TabPanel value="details">
            <DetailsTab title={title} canEdit={canEdit} />
          </TabPanel>
          <TabPanel value="localization">
            <LocalizationTab title={title} canEdit={canEdit} />
          </TabPanel>
          <TabPanel value="genres">
            <GenresTagsTab title={title} canEdit={canEdit} />
          </TabPanel>
          <TabPanel value="cast">
            <CastCrewTab title={title} canEdit={canEdit} />
          </TabPanel>
          {isSeries ? (
            <TabPanel value="seasons">
              <SeasonsTab title={title} canEdit={canEdit} />
            </TabPanel>
          ) : null}
          <TabPanel value="availability">
            <AvailabilityTab title={title} canEdit={canEdit} />
          </TabPanel>
          <TabPanel value="artwork">
            <ArtworkTab title={title} canEdit={canEdit} />
          </TabPanel>
          <TabPanel value="video">
            <VideoTab title={title} canEdit={canEdit} />
          </TabPanel>
          <TabPanel value="rights">
            <RightsTab title={title} canEdit={canEdit} />
          </TabPanel>
          <TabPanel value="workflow">
            <WorkflowTab title={title} />
          </TabPanel>
        </Tabs>
      </div>

      <Modal
        open={Boolean(pendingTab)}
        onOpenChange={(open) => !open && setPendingTab(null)}
        title={t("catalogue.credits.unsaved_title")}
        description={t("catalogue.credits.unsaved_body")}
        size="sm"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setPendingTab(null)}>
              {t("catalogue.credits.unsaved_stay")}
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                setActiveTab(pendingTab);
                setPendingTab(null);
              }}
            >
              {t("catalogue.credits.unsaved_leave")}
            </Button>
          </>
        }
      />
    </div>
  );
}

export default TitleEditorPage;