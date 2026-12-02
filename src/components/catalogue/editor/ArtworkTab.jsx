import { Card } from "@/components/ui/card";
import { ArtworkPanel } from "@/components/catalogue/artwork/ArtworkPanel";
import { t } from "@/i18n";

/** The Artwork tab of the title editor. */
export function ArtworkTab({ title, canEdit = false }) {
  return (
    <Card className="rounded-card border-line bg-surface p-4">
      <h3 className="mb-1 font-display text-sm font-semibold text-ink">
        {t("catalogue.artwork.title")}
      </h3>
      <p className="mb-4 text-[12px] text-ink-subtle">{t("catalogue.artwork.subtitle")}</p>
      <ArtworkPanel ownerType="title" ownerId={title.id} canEdit={canEdit} />
    </Card>
  );
}

export default ArtworkTab;