import { Switch } from "@/components/ui/DsFields";
import { ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { useNotificationPreferences, useSavePreferences } from "@/hooks/useNotificationAdmin";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

const TOGGLES = [
  { key: "new_releases", labelKey: "prefs.new_releases", noteKey: "prefs.new_releases_note" },
  { key: "product_updates", labelKey: "prefs.product_updates", noteKey: "prefs.product_updates_note" },
  { key: "marketing", labelKey: "prefs.marketing", noteKey: "prefs.marketing_note" },
];

/** /account/notifications — the three opt-in switches. */
export function NotificationsTab() {
  const query = useNotificationPreferences();
  const save = useSavePreferences();
  const preferences = query.data?.preferences;

  if (query.isPending) return <Skeleton className="h-56 w-full rounded-card" />;
  if (query.isError) return <ErrorState message={query.error?.message} onRetry={query.refetch} />;

  const toggle = (key, value) => save.mutate({ ...preferences, [key]: value });

  return (
    <div className="space-y-4">
      <div className="divide-y divide-line rounded-card border border-line bg-surface">
        {TOGGLES.map((item) => (
          <div key={item.key} className="flex items-start justify-between gap-4 px-4 py-3.5">
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink">{t(item.labelKey)}</p>
              <p className="mt-0.5 text-[12px] text-ink-muted">{t(item.noteKey)}</p>
            </div>
            <Switch
              checked={Boolean(preferences[item.key])}
              disabled={save.isPending}
              onCheckedChange={(checked) => toggle(item.key, checked === true)}
              aria-label={t(item.labelKey)}
            />
          </div>
        ))}
      </div>

      <p className="text-[13px] text-ink-muted">{t("prefs.always_sent")}</p>
      {query.data?.updated_at ? (
        <p className="text-[12px] text-ink-subtle">
          {t("prefs.saved_at", {
            date: formatLocal(query.data.updated_at, { dateStyle: "medium", timeStyle: "short" }),
          })}
        </p>
      ) : null}
      {save.isError ? <p className="text-sm text-danger">{save.error?.message}</p> : null}
    </div>
  );
}

export default NotificationsTab;