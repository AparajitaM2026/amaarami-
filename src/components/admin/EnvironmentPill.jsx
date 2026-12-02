import { useEnvironment } from "@/hooks/useEnvironment";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/** The live environment value, read from public settings. */
export function EnvironmentPill({ className }) {
  const { environment } = useEnvironment();

  return (
    <span
      className={cn(
        "hidden rounded-full border border-warning/40 bg-warning/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-warning sm:inline-flex",
        className,
      )}
    >
      {t("admin.environment_label")}: {environment}
    </span>
  );
}

export default EnvironmentPill;