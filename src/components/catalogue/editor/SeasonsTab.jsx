import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronUp, Plus } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button, IconButton } from "@/components/ui/DsButton";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ContentStatusPill } from "@/components/catalogue/ContentStatusPill";
import { SeasonModal } from "@/components/catalogue/editor/SeasonModal";
import { EpisodeModal } from "@/components/catalogue/editor/EpisodeModal";
import { Modal } from "@/components/ui/DsModal";
import { ArtworkPanel } from "@/components/catalogue/artwork/ArtworkPanel";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { catalogueService } from "@/services/catalogueService";
import { t } from "@/i18n";

const titleKey = (id) => ["catalogue", "title", id];

/** Seasons and the episodes inside them. */
export function SeasonsTab({ title, canEdit }) {
  const [openSeason, setOpenSeason] = useState(null);
  const [seasonModal, setSeasonModal] = useState({ open: false, season: null });
  const [episodeModal, setEpisodeModal] = useState({ open: false, episode: null });
  const [pendingSeasonDelete, setPendingSeasonDelete] = useState(null);
  const [artworkSeason, setArtworkSeason] = useState(null);

  const seasons = title.seasons ?? [];
  const selected = seasons.find((season) => season.id === openSeason) ?? seasons[0] ?? null;

  const episodes = useQuery({
    queryKey: ["catalogue", "episodes", selected?.id],
    queryFn: () => catalogueService.listEpisodes(selected.id),
    enabled: Boolean(selected?.id),
  });

  const removeSeason = useServiceMutation(catalogueService.deleteSeason, {
    successMessageKey: "catalogue.season.deleted",
    invalidateKeys: [titleKey(title.id)],
  });
  const removeEpisode = useServiceMutation(catalogueService.deleteEpisode, {
    successMessageKey: "catalogue.episode.deleted",
    invalidateKeys: [titleKey(title.id), ["catalogue", "episodes", selected?.id]],
  });
  const reorder = useServiceMutation(catalogueService.reorderEpisodes, {
    successMessageKey: "catalogue.episode.reordered",
    invalidateKeys: [["catalogue", "episodes", selected?.id]],
  });

  const episodeRows = episodes.data?.items ?? [];
  const move = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= episodeRows.length) return;
    const ids = episodeRows.map((row) => row.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    reorder.mutate({ season_id: selected.id, ids });
  };

  if (!seasons.length) {
    return (
      <div className="space-y-4">
        <p className="text-[13px] text-ink-muted">{t("catalogue.season.none")}</p>
        <Button
          size="sm"
          disabled={!canEdit}
          onClick={() => setSeasonModal({ open: true, season: null })}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t("catalogue.season.new")}
        </Button>
        <SeasonModal
          open={seasonModal.open}
          onOpenChange={(open) => setSeasonModal({ open, season: null })}
          titleId={title.id}
          season={seasonModal.season}
          nextNumber={1}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button
          size="sm"
          disabled={!canEdit}
          onClick={() => setSeasonModal({ open: true, season: null })}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t("catalogue.season.new")}
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <ul className="space-y-2">
          {seasons.map((season) => (
            <li key={season.id}>
              <button
                type="button"
                onClick={() => setOpenSeason(season.id)}
                className={`w-full rounded-field border px-3 py-2 text-start transition-colors ${
                  selected?.id === season.id
                    ? "border-brand/60 bg-brand/10"
                    : "border-line bg-surface hover:border-white/25"
                }`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm text-ink">
                    {season.season_number}. {season.name || t("catalogue.season.untitled")}
                  </span>
                  <ContentStatusPill status={season.status} />
                </span>
                <span className="mt-1 block text-[12px] text-ink-subtle">
                  {t("catalogue.season.episode_count", { count: season.episode_count ?? 0 })}
                </span>
              </button>
            </li>
          ))}
        </ul>

        <Card className="rounded-card border-line bg-surface p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-ink">
              {t("catalogue.episode.plural")}
            </h3>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="ghost"
                disabled={!canEdit}
                onClick={() => setSeasonModal({ open: true, season: selected })}
              >
                {t("catalogue.season.edit")}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={!canEdit}
                onClick={() => setArtworkSeason(selected)}
              >
                {t("catalogue.artwork.title")}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={!canEdit}
                onClick={() => setPendingSeasonDelete(selected)}
              >
                {t("catalogue.season.delete")}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={!canEdit}
                onClick={() => setEpisodeModal({ open: true, episode: null })}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {t("catalogue.episode.new")}
              </Button>
            </div>
          </div>

          <ul className="divide-y divide-line">
            {episodeRows.length === 0 ? (
              <li className="py-6 text-center text-[13px] text-ink-subtle">
                {t("catalogue.episode.none")}
              </li>
            ) : (
              episodeRows.map((episode, index) => (
                <li key={episode.id} className="flex items-center gap-2 py-2">
                  <span className="w-6 shrink-0 text-end font-mono text-[12px] text-ink-subtle">
                    {episode.episode_number}
                  </span>
                  <button
                    type="button"
                    className="min-w-0 flex-1 truncate text-start text-sm text-ink hover:text-brand"
                    onClick={() => setEpisodeModal({ open: true, episode })}
                  >
                    {episode.name}
                  </button>
                  <span className="hidden text-[12px] text-ink-subtle sm:inline">
                    {episode.runtime_min ? `${episode.runtime_min} min` : ""}
                  </span>
                  <ContentStatusPill status={episode.status} />
                  <IconButton
                    label={t("catalogue.credits.up")}
                    size="sm"
                    disabled={!canEdit || index === 0}
                    onClick={() => move(index, -1)}
                  >
                    <ChevronUp className="h-4 w-4" aria-hidden="true" />
                  </IconButton>
                  <IconButton
                    label={t("catalogue.credits.down")}
                    size="sm"
                    disabled={!canEdit || index === episodeRows.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  </IconButton>
                  <IconButton
                    label={t("common.remove")}
                    size="sm"
                    disabled={!canEdit}
                    onClick={() => removeEpisode.mutate(episode.id)}
                  >
                    <span className="text-[11px]">{t("common.remove")}</span>
                  </IconButton>
                </li>
              ))
            )}
          </ul>
        </Card>
      </div>

      <SeasonModal
        open={seasonModal.open}
        onOpenChange={(open) => setSeasonModal((current) => ({ ...current, open }))}
        titleId={title.id}
        season={seasonModal.season}
        nextNumber={seasons.length + 1}
      />
      <EpisodeModal
        open={episodeModal.open}
        onOpenChange={(open) => setEpisodeModal((current) => ({ ...current, open }))}
        titleId={title.id}
        seasonId={selected?.id}
        episode={episodeModal.episode}
        nextNumber={episodeRows.length + 1}
        canEdit={canEdit}
      />
      <Modal
        open={Boolean(artworkSeason)}
        onOpenChange={(open) => !open && setArtworkSeason(null)}
        title={t("catalogue.artwork.title")}
        size="xl"
      >
        {artworkSeason ? (
          <div className="max-h-[70vh] overflow-y-auto">
            <ArtworkPanel ownerType="season" ownerId={artworkSeason.id} canEdit={canEdit} />
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingSeasonDelete)}
        onOpenChange={(open) => !open && setPendingSeasonDelete(null)}
        title={t("catalogue.season.delete_title")}
        description={t("catalogue.season.delete_body")}
        confirmLabel={t("common.remove")}
        onConfirm={async () => {
          await removeSeason.mutateAsync(pendingSeasonDelete.id);
          setPendingSeasonDelete(null);
        }}
      />
    </div>
  );
}

export default SeasonsTab;