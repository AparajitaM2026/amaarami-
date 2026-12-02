import { GripVertical, Pencil, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/DsBadge";
import { IconButton } from "@/components/ui/DsButton";
import { Switch } from "@/components/ui/DsFields";
import { formatLocal } from "@/domain/dates";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

function windowLabel(row) {
  if (!row.active_from && !row.active_to) return t("homepage.always");
  const from = row.active_from ? formatLocal(row.active_from) : "…";
  const to = row.active_to ? formatLocal(row.active_to) : "…";
  return `${from} – ${to}`;
}

/** One home row in the sortable list. */
export function RowCard({
  row,
  innerRef,
  draggableProps,
  dragHandleProps,
  isDragging,
  canEdit,
  onEdit,
  onDelete,
  onToggleActive,
}) {
  return (
    <div
      ref={innerRef}
      {...draggableProps}
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-card border border-line bg-surface p-3",
        isDragging && "border-brand/60 shadow-lg",
      )}
    >
      <span
        {...dragHandleProps}
        className={cn(
          "flex h-8 w-6 items-center justify-center text-ink-subtle",
          canEdit ? "cursor-grab" : "opacity-40",
        )}
        aria-hidden="true"
      >
        <GripVertical className="h-4 w-4" />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[14px] font-semibold text-ink">{row.name}</p>
          <Badge>{t(`homepage.type_${row.row_type}`)}</Badge>
          {row.is_kids_row ? <Badge variant="info">{t("homepage.kids_row")}</Badge> : null}
        </div>
        <p className="mt-1 text-[12px] text-ink-subtle">
          {row.source_name ? `${row.source_name} · ` : ""}
          {row.target_markets?.length ? row.target_markets.join(", ") : t("homepage.all_markets")}
          {" · "}
          {windowLabel(row)}
          {row.item_count ? ` · ${t("homepage.items_count", { count: row.item_count })}` : ""}
        </p>
      </div>

      <Switch
        checked={row.is_active !== false}
        disabled={!canEdit}
        onCheckedChange={(checked) => onToggleActive(row, checked)}
        label={row.is_active !== false ? t("common.on") : t("common.off")}
      />

      <div className="flex items-center gap-1">
        <IconButton label={t("common.edit")} size="sm" disabled={!canEdit} onClick={() => onEdit(row)}>
          <Pencil className="h-4 w-4" aria-hidden="true" />
        </IconButton>
        <IconButton
          label={t("common.remove")}
          size="sm"
          disabled={!canEdit}
          onClick={() => onDelete(row)}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </IconButton>
      </div>
    </div>
  );
}

export default RowCard;