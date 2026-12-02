import { Eye } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { useViewAs } from "@/hooks/useViewAs";
import { t } from "@/i18n";

/** Stays in view while a Super Admin works as another role, with one click out. */
export function ViewAsBanner() {
  const { viewAs, available, setViewAs, busy } = useViewAs();
  if (!available || !viewAs) return null;

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-2 border-b border-dev/40 bg-dev/10 px-4 py-2 text-[12px] text-dev md:px-8"
    >
      <span className="inline-flex items-center gap-2">
        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
        {t("admin.view_as.banner", { role: viewAs })}
      </span>
      <Button variant="secondary" size="sm" disabled={busy} onClick={() => setViewAs("")}>
        {t("admin.view_as.exit")}
      </Button>
    </div>
  );
}

export default ViewAsBanner;