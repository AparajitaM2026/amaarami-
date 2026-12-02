import { Plus } from "lucide-react";
import { t } from "@/i18n";

/** The "Add profile" tile, matching the size of a ProfileTile. */
export function AddProfileTile({ onClick }) {
  return (
    <div className="flex w-[112px] flex-col items-center gap-2 sm:w-40">
      <button
        type="button"
        onClick={onClick}
        aria-label={t("profiles.add_profile")}
        className="flex aspect-square w-full items-center justify-center rounded-card border-2 border-dashed border-line text-ink-muted transition-colors duration-150 hover:border-brand hover:text-ink"
      >
        <Plus className="h-7 w-7" aria-hidden="true" />
      </button>
      <span className="truncate text-sm font-medium text-ink-muted">{t("profiles.add_profile")}</span>
    </div>
  );
}

export default AddProfileTile;