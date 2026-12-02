import { EmptyState, ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { t } from "@/i18n";

/**
 * Rows out of a query result. The standard lists answer { items, total, … };
 * a bare array is accepted too, and anything else is an empty list, so an
 * isEmpty check can never fail on a non-array.
 */
export function toRows(value) {
  if (Array.isArray(value)) return value;
  if (value && Array.isArray(value.items)) return value.items;
  return [];
}

/**
 * Rendering for a React Query result: skeleton while loading, ErrorState with
 * Retry on failure, EmptyState when the data is empty, children(data) otherwise.
 *
 * <QueryState query={query} isEmpty={(rows) => rows.length === 0} empty={{ … }}>
 *   {(data) => <DataTable rows={data.items} />}
 * </QueryState>
 */
export function QueryState({ query, skeleton, empty, isEmpty, children }) {
  if (!query) return null;

  if (query.isPending) {
    return skeleton ?? <Skeleton className="h-24 w-full" />;
  }

  if (query.isError) {
    return (
      <ErrorState
        message={query.error?.message || t("common.error_message")}
        onRetry={() => query.refetch()}
      />
    );
  }

  if (isEmpty && isEmpty(toRows(query.data))) {
    return <EmptyState {...empty} />;
  }

  return children ? children(query.data) : null;
}

export default QueryState;