/**
 * The standard list envelope. Every list function answers exactly this shape:
 *
 *   { items: [...], total: <number>, page: <number>, page_size: <number> }
 *
 * A non-paginated list uses page 1 and page_size equal to total. A non-array
 * value is normalised to an empty list so the envelope is always well formed.
 */
export function listResult(items, page = 1, pageSize = null) {
  const rows = Array.isArray(items) ? items : [];
  return {
    items: rows,
    total: rows.length,
    page,
    page_size: pageSize ?? rows.length,
  };
}

export default listResult;