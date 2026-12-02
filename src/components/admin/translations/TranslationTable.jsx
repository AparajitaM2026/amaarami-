import { useState } from "react";
import { TranslationRow } from "./TranslationRow";
import { Button } from "@/components/ui/DsButton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { t } from "@/i18n";

/** The per-language table: key, English source, translation, status. */
export function TranslationTable({
  rows,
  dir,
  isLoading,
  isError,
  error,
  onRetry,
  onSave,
  onReview,
  savingKey,
}) {
  const [selected, setSelected] = useState([]);
  const [reviewing, setReviewing] = useState(false);
  const selectedSet = new Set(selected);
  const allSelected = rows.length > 0 && rows.every((row) => selectedSet.has(row.key));

  const toggle = (key) =>
    setSelected((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
    );

  const toggleAll = () =>
    setSelected(allSelected ? [] : [...new Set([...selected, ...rows.map((row) => row.key)])]);

  if (isError) {
    return (
      <ErrorState
        title={t("adminI18n.table.error_title")}
        message={error?.message ?? t("adminI18n.table.error_body")}
        onRetry={onRetry}
      />
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-12 w-full" />
        ))}
      </div>
    );
  }

  if (!rows.length) {
    return (
      <EmptyState
        title={t("adminI18n.table.empty_title")}
        message={t("adminI18n.table.empty_body")}
      />
    );
  }

  return (
    <div className="space-y-3">
      {selected.length ? (
        <div className="flex flex-wrap items-center gap-3 rounded-card border border-line bg-surface px-3 py-2">
          <span className="text-[12px] text-ink-muted">
            {t("adminI18n.table.selected", { count: selected.length })}
          </span>
          <Button
            size="sm"
            variant="secondary"
            loading={reviewing}
            onClick={async () => {
              setReviewing(true);
              try {
                await onReview?.(selected);
                setSelected([]);
              } finally {
                setReviewing(false);
              }
            }}
          >
            {t("adminI18n.table.mark_reviewed")}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected([])}>
            {t("common.cancel")}
          </Button>
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-card border border-line">
        <table className="w-full min-w-[720px] border-collapse">
          <thead>
            <tr className="border-b border-line bg-surface text-[12px] uppercase tracking-[0.06em] text-ink-subtle">
              <th className="w-10 px-3 py-2">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  aria-label={t("adminI18n.table.select_all")}
                  className="h-4 w-4 rounded-sm border-line bg-surface accent-brand"
                />
              </th>
              <th className="px-3 py-2 text-start">{t("adminI18n.table.key")}</th>
              <th className="px-3 py-2 text-start">{t("adminI18n.table.translation")}</th>
              <th className="px-3 py-2 text-start">{t("adminI18n.table.status")}</th>
              <th className="px-3 py-2 text-end">{t("adminI18n.table.actions")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <TranslationRow
                key={row.key}
                row={row}
                dir={dir}
                selected={selectedSet.has(row.key)}
                onToggle={toggle}
                onSave={onSave}
                saving={savingKey === row.key}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default TranslationTable;