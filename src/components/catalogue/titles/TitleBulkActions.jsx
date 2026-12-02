import { Button } from "@/components/ui/DsButton";
import { useToast } from "@/components/ui/use-toast";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { catalogueService } from "@/services/catalogueService";
import { TITLES_KEY, PUBLISHING_QUEUE_KEY } from "@/hooks/useCatalogueTitles";
import { t } from "@/i18n";

/** Submit-for-review and archive, applied to every selected title. */
export function TitleBulkActions({ selectedIds, onDone }) {
  const { toast } = useToast();
  const bulk = useServiceMutation(catalogueService.bulkChangeStatus, {
    invalidateKeys: [TITLES_KEY, PUBLISHING_QUEUE_KEY],
  });

  const run = async (to_status) => {
    const result = await bulk.mutateAsync({ ids: selectedIds, to_status });
    const skipped = result?.skipped ?? [];
    toast({
      title:
        skipped.length === 0
          ? t("catalogue.bulk.done", { count: result?.updated_count ?? 0 })
          : t("catalogue.bulk.done_partial", {
              count: result?.updated_count ?? 0,
              skipped: skipped.length,
            }),
      description: skipped.length
        ? skipped.slice(0, 3).map((row) => `${row.id.slice(-6)}: ${row.message}`).join(" · ")
        : undefined,
    });
    onDone();
  };

  if (!selectedIds.length) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-field border border-line bg-surface px-3 py-2">
      <span className="text-[13px] text-ink-muted">
        {t("catalogue.bulk.selected", { count: selectedIds.length })}
      </span>
      <Button
        size="sm"
        variant="secondary"
        loading={bulk.isPending}
        onClick={() => run("in_review")}
      >
        {t("catalogue.action.submit_review")}
      </Button>
      <Button
        size="sm"
        variant="ghost"
        loading={bulk.isPending}
        onClick={() => run("archived")}
      >
        {t("catalogue.action.archive")}
      </Button>
      <Button size="sm" variant="ghost" onClick={onDone}>
        {t("catalogue.bulk.clear")}
      </Button>
    </div>
  );
}

export default TitleBulkActions;