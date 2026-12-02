import { useState } from "react";
import { ImageIcon, Star, Trash2 } from "lucide-react";
import { Button, IconButton } from "@/components/ui/DsButton";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { ArtworkSlot } from "@/components/catalogue/artwork/ArtworkSlot";
import { ArtworkUploadModal } from "@/components/catalogue/artwork/ArtworkUploadModal";
import { useArtwork } from "@/hooks/useArtwork";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { artworkService } from "@/services/artworkService";
import { ARTWORK_SLOTS } from "@/domain/artwork";
import { t } from "@/i18n";

/**
 * Every artwork slot for one owner (title, season, episode, collection or
 * person), plus the extra images that are not primary.
 */
export function ArtworkPanel({ ownerType, ownerId, canEdit }) {
  const query = useArtwork(ownerType, ownerId);
  const [uploadType, setUploadType] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);

  const key = ["catalogue", "artwork", ownerType, ownerId];
  const setPrimary = useServiceMutation(artworkService.setPrimary, {
    successMessageKey: "catalogue.artwork.primary_set",
    invalidateKeys: [key],
  });
  const remove = useServiceMutation(artworkService.remove, {
    successMessageKey: "catalogue.artwork.deleted",
    invalidateKeys: [key],
  });

  if (query.isPending) return <Skeleton className="h-64 w-full" />;
  if (query.isError) {
    return <ErrorState message={query.error?.message} onRetry={() => query.refetch()} />;
  }

  const rows = query.data?.items ?? [];
  const primaryFor = (type) => {
    const own = rows.filter((row) => row.artwork_type === type);
    return own.find((row) => row.is_primary) ?? own[0] ?? null;
  };
  const others = rows.filter((row) => !row.is_primary);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {ARTWORK_SLOTS.map((slot) => (
          <ArtworkSlot
            key={slot.value}
            slot={slot}
            primary={primaryFor(slot.value)}
            canEdit={canEdit}
            onUpload={() => setUploadType(slot.value)}
          />
        ))}
      </div>

      <div className="rounded-card border border-line bg-surface p-4">
        <h3 className="mb-2 flex items-center gap-2 font-display text-sm font-semibold text-ink">
          <ImageIcon className="h-4 w-4 text-ink-muted" aria-hidden="true" />
          {t("catalogue.artwork.gallery")}
        </h3>
        {others.length === 0 ? (
          <p className="text-[13px] text-ink-subtle">{t("catalogue.artwork.none")}</p>
        ) : (
          <ul className="divide-y divide-line">
            {others.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center gap-2 py-2">
                <span className="w-28 shrink-0 text-[12px] uppercase tracking-[0.06em] text-ink-muted">
                  {t(`catalogue.artwork.type_${row.artwork_type}`)}
                </span>
                <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-ink-subtle">
                  {t("catalogue.artwork.dimensions", {
                    width: row.width ?? "?",
                    height: row.height ?? "?",
                  })}
                  {row.language_code ? ` · ${row.language_code}` : ""}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={!canEdit}
                  onClick={() => setPrimary.mutate(row.id)}
                >
                  <Star className="h-4 w-4" aria-hidden="true" />
                  {t("catalogue.artwork.make_primary")}
                </Button>
                <IconButton
                  label={t("catalogue.artwork.delete")}
                  size="sm"
                  disabled={!canEdit}
                  onClick={() => setPendingDelete(row)}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </IconButton>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ArtworkUploadModal
        open={Boolean(uploadType)}
        onOpenChange={(open) => !open && setUploadType(null)}
        ownerType={ownerType}
        ownerId={ownerId}
        artworkType={uploadType}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={t("catalogue.artwork.delete_title")}
        description={t("catalogue.artwork.delete_body")}
        confirmLabel={t("common.remove")}
        onConfirm={async () => {
          await remove.mutateAsync(pendingDelete.id);
          setPendingDelete(null);
        }}
      />
    </div>
  );
}

export default ArtworkPanel;