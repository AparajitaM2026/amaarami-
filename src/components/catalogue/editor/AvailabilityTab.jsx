import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/DsButton";
import { Input, Select } from "@/components/ui/DsFields";
import { CountryPicker } from "@/components/catalogue/CountryPicker";
import { availabilityLabel } from "@/components/catalogue/AvailabilityLabel";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { catalogueService } from "@/services/catalogueService";
import { TERRITORY_MODE } from "@/domain/enums";
import { t } from "@/i18n";

/** Where the title can be watched, and the plan tier it needs. */
export function AvailabilityTab({ title, canEdit }) {
  const [mode, setMode] = useState(title.territory_mode ?? "allow");
  const [territories, setTerritories] = useState(title.territories ?? []);
  const [tier, setTier] = useState(String(title.min_plan_tier ?? 1));

  const save = useServiceMutation(catalogueService.updateTitle, {
    successMessageKey: "catalogue.availability.saved",
    invalidateKeys: [["catalogue", "title", title.id], ["catalogue", "titles"]],
  });

  useEffect(() => {
    setMode(title.territory_mode ?? "allow");
    setTerritories(title.territories ?? []);
    setTier(String(title.min_plan_tier ?? 1));
  }, [title]);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.availability.mode")}</span>
          <Select
            value={mode}
            onValueChange={setMode}
            disabled={!canEdit}
            options={TERRITORY_MODE.map((value) => ({
              value,
              label: t(`catalogue.availability.mode_${value}`),
            }))}
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.availability.min_plan_tier")}</span>
          <Input
            value={tier}
            onChange={(event) => setTier(event.target.value)}
            inputMode="numeric"
            disabled={!canEdit}
          />
        </label>
      </div>

      <Card className="rounded-card border-line bg-surface p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-semibold text-ink">
            {t("catalogue.availability.countries")}
          </h3>
          <span className="text-[12px] text-ink-muted">
            {availabilityLabel(mode, territories)}
          </span>
        </div>
        <p className="mb-3 text-[12px] text-ink-subtle">
          {t(mode === "block" ? "catalogue.availability.block_help" : "catalogue.availability.allow_help")}
        </p>
        <CountryPicker value={territories} onChange={setTerritories} />
      </Card>

      <div className="flex justify-end">
        <Button
          loading={save.isPending}
          disabled={!canEdit}
          onClick={() =>
            save.mutate({
              id: title.id,
              territory_mode: mode,
              territories,
              min_plan_tier: Number(tier) || 1,
            })
          }
        >
          {t("common.save")}
        </Button>
      </div>
    </div>
  );
}

export default AvailabilityTab;