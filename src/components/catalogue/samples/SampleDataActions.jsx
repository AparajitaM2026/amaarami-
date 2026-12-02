import { useState } from "react";
import { Database, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { DevBadge } from "@/components/ui/DsBadge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { catalogueService } from "@/services/catalogueService";
import { useEnvironment } from "@/hooks/useEnvironment";
import { t } from "@/i18n";

/**
 * Development-only helpers: load or delete the sample catalogue (four movies,
 * two series, their seasons, episodes and people). Never rendered in production.
 */
export function SampleDataActions() {
  const { isProduction, isLoading } = useEnvironment();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const load = useServiceMutation(catalogueService.loadSamples, {
    successMessageKey: "catalogue.samples.loaded",
    invalidateKeys: [["catalogue"]],
  });
  const clear = useServiceMutation(catalogueService.deleteSamples, {
    successMessageKey: "catalogue.samples.deleted",
    invalidateKeys: [["catalogue"]],
  });

  if (isLoading || isProduction) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-field border border-dev/30 bg-dev/10 px-3 py-2">
      <DevBadge />
      <Button size="sm" variant="secondary" loading={load.isPending} onClick={() => load.mutate({})}>
        <Database className="h-4 w-4" aria-hidden="true" />
        {t("catalogue.samples.load")}
      </Button>
      <Button
        size="sm"
        variant="ghost"
        loading={clear.isPending}
        onClick={() => setConfirmDelete(true)}
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
        {t("catalogue.samples.delete")}
      </Button>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={t("catalogue.samples.delete_title")}
        description={t("catalogue.samples.delete_body")}
        confirmLabel={t("common.remove")}
        onConfirm={async () => {
          await clear.mutateAsync({});
          setConfirmDelete(false);
        }}
      />
    </div>
  );
}

export default SampleDataActions;