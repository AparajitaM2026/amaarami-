import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/DsButton";
import { Checkbox } from "@/components/ui/DsFields";
import { Badge } from "@/components/ui/DsBadge";
import { useGenres, useTags, GENRES_KEY, TAGS_KEY } from "@/hooks/useCatalogueReference";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { catalogueService } from "@/services/catalogueService";
import { t } from "@/i18n";

/** The title's genres (one primary) and tags. */
export function GenresTagsTab({ title, canEdit }) {
  const genres = useGenres();
  const tags = useTags();
  const [selected, setSelected] = useState([]);
  const [primary, setPrimary] = useState("");
  const [tagIds, setTagIds] = useState([]);

  const saveGenres = useServiceMutation(catalogueService.setGenres, {
    successMessageKey: "catalogue.genres.saved",
    invalidateKeys: [["catalogue", "title", title.id], GENRES_KEY],
  });
  const saveTags = useServiceMutation(catalogueService.setTags, {
    successMessageKey: "catalogue.tags.saved",
    invalidateKeys: [["catalogue", "title", title.id], TAGS_KEY],
  });

  useEffect(() => {
    const links = title.genres ?? [];
    setSelected(links.map((row) => row.genre_id));
    setPrimary(links.find((row) => row.is_primary)?.genre_id ?? "");
    setTagIds((title.tags ?? []).map((row) => row.tag_id));
  }, [title]);

  const toggleGenre = (genreId) => {
    setSelected((current) => {
      const next = current.includes(genreId)
        ? current.filter((id) => id !== genreId)
        : [...current, genreId];
      if (primary && !next.includes(primary)) setPrimary(next[0] ?? "");
      if (!primary && next.length) setPrimary(next[0]);
      return next;
    });
  };

  const toggleTag = (tagId) =>
    setTagIds((current) =>
      current.includes(tagId) ? current.filter((id) => id !== tagId) : [...current, tagId],
    );

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="rounded-card border-line bg-surface p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-display text-sm font-semibold text-ink">{t("catalogue.title.genres")}</h3>
          <Badge variant={primary ? "success" : "warning"}>
            {primary ? t("catalogue.genres.primary_set") : t("catalogue.genres.no_primary")}
          </Badge>
        </div>
        <div className="max-h-72 space-y-2 overflow-y-auto pe-1">
          {(genres.data?.items ?? []).map((genre) => (
            <div key={genre.id} className="flex items-center justify-between gap-3">
              <Checkbox
                checked={selected.includes(genre.id)}
                onCheckedChange={() => toggleGenre(genre.id)}
                disabled={!canEdit}
                label={genre.name}
              />
              <button
                type="button"
                disabled={!canEdit || !selected.includes(genre.id)}
                onClick={() => setPrimary(genre.id)}
                className={`rounded-full border px-2 py-0.5 text-[11px] transition-colors ${
                  primary === genre.id
                    ? "border-brand bg-brand/15 text-ink"
                    : "border-line text-ink-subtle hover:text-ink"
                }`}
              >
                {t("catalogue.genres.make_primary")}
              </button>
            </div>
          ))}
        </div>
        <div className="mt-4 flex justify-end">
          <Button
            size="sm"
            loading={saveGenres.isPending}
            disabled={!canEdit}
            onClick={() =>
              saveGenres.mutate({
                id: title.id,
                genres: selected.map((genreId) => ({
                  genre_id: genreId,
                  is_primary: genreId === primary,
                })),
              })
            }
          >
            {t("common.save")}
          </Button>
        </div>
      </Card>

      <Card className="rounded-card border-line bg-surface p-4">
        <h3 className="mb-3 font-display text-sm font-semibold text-ink">{t("catalogue.title.tags")}</h3>
        <div className="max-h-72 space-y-2 overflow-y-auto pe-1">
          {(tags.data?.items ?? []).map((tag) => (
            <Checkbox
              key={tag.id}
              checked={tagIds.includes(tag.id)}
              onCheckedChange={() => toggleTag(tag.id)}
              disabled={!canEdit}
              label={`${tag.name} · ${t(`catalogue.tag_type.${tag.tag_type}`)}`}
            />
          ))}
        </div>
        <div className="mt-4 flex justify-end">
          <Button
            size="sm"
            loading={saveTags.isPending}
            disabled={!canEdit}
            onClick={() => saveTags.mutate({ id: title.id, tag_ids: tagIds })}
          >
            {t("common.save")}
          </Button>
        </div>
      </Card>
    </div>
  );
}

export default GenresTagsTab;