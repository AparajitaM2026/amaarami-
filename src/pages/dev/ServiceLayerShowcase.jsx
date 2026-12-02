import { DevBadge } from "@/components/ui/DsBadge";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { QueryState } from "@/components/ui/QueryState";
import { formatLocal } from "@/domain/dates";
import { useHealth } from "@/hooks/useHealth";
import { t } from "@/i18n";

function HealthValue({ label, value }) {
  return (
    <div>
      <dt className="text-[12px] uppercase tracking-[0.14em] text-ink-subtle">{label}</dt>
      <dd className="mt-1 break-words font-mono text-sm text-ink">{value}</dd>
    </div>
  );
}

/** Proves the chain end to end: component → useHealth → systemService → adapter → function. */
export function ServiceLayerShowcase() {
  const health = useHealth();

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-display text-d4 font-semibold text-ink">{t("ds.service_layer")}</h2>
        <DevBadge />
      </div>
      <p className="mt-2 max-w-2xl text-sm text-ink-muted">{t("ds.service_layer_hint")}</p>

      <div className="mt-6">
        <QueryState
          query={health}
          skeleton={<Skeleton className="h-24 w-full max-w-2xl" />}
          isEmpty={() => false}
        >
          {(data) => (
            <dl className="grid max-w-2xl grid-cols-1 gap-5 rounded-card border border-line bg-surface p-5 sm:grid-cols-3">
              <HealthValue label={t("ds.health_status")} value={data?.status ?? "—"} />
              <HealthValue
                label={t("ds.health_server_time")}
                value={formatLocal(data?.server_time) || "—"}
              />
              <HealthValue label={t("ds.health_environment")} value={data?.environment ?? "—"} />
            </dl>
          )}
        </QueryState>
      </div>
    </div>
  );
}

export default ServiceLayerShowcase;