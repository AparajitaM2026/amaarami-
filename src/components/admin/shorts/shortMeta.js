/** Status → badge variant, shared by the list and the editor. */
export function statusVariant(status) {
  if (status === "published") return "success";
  if (status === "in_review") return "warning";
  if (status === "archived") return "danger";
  return "neutral";
}
