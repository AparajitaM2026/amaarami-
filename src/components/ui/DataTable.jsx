import { ArrowDown, ArrowUp, ChevronsUpDown, Table2 } from "lucide-react";
import { Checkbox } from "@/components/ui/DsFields";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/**
 * Data table with sortable headers, optional row selection and built-in
 * loading, empty and error states.
 *
 * columns: [{ key, header, sortable, className, render(row) }]
 * rows: an array; anything else (missing, an object, a paged envelope handed in
 * by mistake) is treated as an empty list so the table never crashes.
 */
export function DataTable({
  columns = [],
  rows = [],
  rowKey = "id",
  loading = false,
  error = null,
  onRetry,
  emptyTitle,
  emptyMessage,
  sort,
  onSort,
  selectable = false,
  selectedIds = [],
  onSelectionChange,
  className,
}) {
  const safeRows = Array.isArray(rows) ? rows : [];
  const safeColumns = Array.isArray(columns) ? columns : [];
  const safeSelected = Array.isArray(selectedIds) ? selectedIds : [];

  if (error) {
    return <ErrorState message={error} onRetry={onRetry} className={className} />;
  }

  if (!loading && safeRows.length === 0) {
    return (
      <EmptyState
        icon={Table2}
        title={emptyTitle || t("common.empty_title")}
        message={emptyMessage}
        className={className}
      />
    );
  }

  const allSelected =
    safeRows.length > 0 && safeRows.every((row) => safeSelected.includes(row[rowKey]));

  const toggleAll = () => {
    if (!onSelectionChange) return;
    onSelectionChange(allSelected ? [] : safeRows.map((row) => row[rowKey]));
  };

  const toggleRow = (id) => {
    if (!onSelectionChange) return;
    onSelectionChange(
      safeSelected.includes(id)
        ? safeSelected.filter((value) => value !== id)
        : [...safeSelected, id],
    );
  };

  return (
    <div className={cn("overflow-x-auto rounded-card border border-line bg-surface", className)}>
      <table className="w-full min-w-[640px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-line bg-white/[0.02]">
            {selectable ? (
              <th scope="col" className="w-10 px-4 py-3 text-start">
                <Checkbox
                  checked={allSelected}
                  onCheckedChange={toggleAll}
                  aria-label={t("ds.select_all")}
                />
              </th>
            ) : null}
            {safeColumns.map((column) => {
              const active = sort?.key === column.key;
              const Icon = !active ? ChevronsUpDown : sort.direction === "asc" ? ArrowUp : ArrowDown;
              return (
                <th
                  key={column.key}
                  scope="col"
                  className={cn(
                    "whitespace-nowrap px-4 py-3 text-start text-[12px] font-medium uppercase tracking-[0.06em] text-ink-muted",
                    column.className,
                  )}
                  aria-sort={
                    active ? (sort.direction === "asc" ? "ascending" : "descending") : "none"
                  }
                >
                  {column.sortable ? (
                    <button
                      type="button"
                      onClick={() => onSort?.(column.key)}
                      className="inline-flex items-center gap-1.5 rounded-sm text-ink-muted transition-colors duration-150 hover:text-ink"
                    >
                      {column.header}
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: 5 }).map((_, rowIndex) => (
                <tr key={`skeleton-${rowIndex}`} className="border-b border-line/60 last:border-0">
                  {selectable ? (
                    <td className="px-4 py-4">
                      <Skeleton className="h-4 w-4" />
                    </td>
                  ) : null}
                  {safeColumns.map((column) => (
                    <td key={column.key} className="px-4 py-4">
                      <Skeleton className="h-3.5 w-3/4" />
                    </td>
                  ))}
                </tr>
              ))
            : safeRows.map((row) => (
                <tr
                  key={row[rowKey]}
                  className="border-b border-line/60 transition-colors duration-150 last:border-0 hover:bg-white/[0.03]"
                >
                  {selectable ? (
                    <td className="px-4 py-3.5">
                      <Checkbox
                        checked={safeSelected.includes(row[rowKey])}
                        onCheckedChange={() => toggleRow(row[rowKey])}
                        aria-label={t("ds.select_row")}
                      />
                    </td>
                  ) : null}
                  {safeColumns.map((column) => (
                    <td
                      key={column.key}
                      className={cn("px-4 py-3.5 align-middle text-ink", column.className)}
                    >
                      {column.render ? column.render(row) : row[column.key]}
                    </td>
                  ))}
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  );
}

export default DataTable;