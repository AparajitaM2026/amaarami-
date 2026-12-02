import { useState } from "react";
import { History, Trash2, X } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/DsButton";
import { Select } from "@/components/ui/DsFields";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { ProgressBar } from "@/components/subscriber/ProgressBar";
import { useActiveProfile } from "@/components/profile/ActiveProfileContext";
import { useCountry } from "@/hooks/useCountry";
import { useHistory } from "@/hooks/useEngagement";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

/** Account → History: one profile at a time, with hide and Hide all. */
export function HistoryTab() {
  const { profiles, activeProfile } = useActiveProfile();
  const { country } = useCountry();
  const [profileId, setProfileId] = useState(activeProfile?.id ?? "");
  const [confirmAll, setConfirmAll] = useState(false);
  const { query, hide, hideAll } = useHistory(profileId, country);
  const items = query.data?.items ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="w-full max-w-xs">
          <label htmlFor="history-profile" className="mb-1.5 block text-[13px] text-ink-muted">
            {t("common.profile")}
          </label>
          <Select
            id="history-profile"
            value={profileId}
            onValueChange={setProfileId}
            options={profiles.map((row) => ({ value: row.id, label: row.name }))}
            placeholder={t("profiles.choose_profile")}
          />
        </div>
        {items.length ? (
          <Button variant="secondary" size="sm" onClick={() => setConfirmAll(true)}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            {t("history.hide_all")}
          </Button>
        ) : null}
      </div>

      {!profileId || query.isPending ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-16 w-full rounded-card" />
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState message={query.error?.message} onRetry={query.refetch} />
      ) : items.length ? (
        <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
          {items.map((row) => (
            <li key={row.id} className="flex items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <Link
                  to="/title/$slug"
                  params={{ slug: row.slug }}
                  className="block truncate text-[14px] font-medium text-ink hover:text-brand"
                >
                  {row.name}
                </Link>
                <p className="truncate text-[12px] text-ink-muted">
                  {[row.episode_label, row.episode_name].filter(Boolean).join(" · ") || t("history.movie")}
                </p>
                <div className="mt-1.5 flex items-center gap-2">
                  <ProgressBar value={Number(row.percent_watched) / 100} className="h-1 w-32 bg-white/10" />
                  <span className="text-[12px] text-ink-subtle">
                    {row.is_completed
                      ? t("discovery.watched")
                      : `${Math.round(Number(row.percent_watched) || 0)}%`}
                  </span>
                </div>
              </div>
              <span className="hidden shrink-0 text-[12px] text-ink-subtle sm:block">
                {formatLocal(row.last_watched_at)}
              </span>
              <Button
                variant="ghost"
                size="sm"
                className="text-ink-muted"
                onClick={() => hide.mutate({ titleId: row.title_id, episodeId: row.episode_id })}
              >
                <X className="h-4 w-4" aria-hidden="true" />
                {t("history.hide")}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={History} title={t("history.empty_title")} message={t("history.empty")} />
      )}

      <ConfirmDialog
        open={confirmAll}
        onOpenChange={setConfirmAll}
        title={t("history.hide_all_title")}
        description={t("history.hide_all_body")}
        confirmLabel={t("history.hide_all")}
        onConfirm={() => hideAll.mutateAsync()}
      />
    </div>
  );
}

export default HistoryTab;