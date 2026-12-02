import { ChevronLeft, ChevronRight } from "lucide-react";
import { IconButton } from "@/components/ui/DsButton";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/** Simple, keyboard-friendly pagination: previous / next plus the page count. */
export function Pagination({ page = 1, pageCount = 1, onPageChange, className }) {
  const canPrev = page > 1;
  const canNext = page < pageCount;
  return (
    <nav
      aria-label="Pagination"
      className={cn("flex items-center justify-between gap-3 py-3", className)}
    >
      <p className="text-sm text-ink-muted">
        {t("common.page_x_of_y", { page, total: pageCount })}
      </p>
      <div className="flex items-center gap-1">
        <IconButton
          label={t("common.previous")}
          size="sm"
          variant="secondary"
          disabled={!canPrev}
          onClick={() => canPrev && onPageChange?.(page - 1)}
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </IconButton>
        <IconButton
          label={t("common.next")}
          size="sm"
          variant="secondary"
          disabled={!canNext}
          onClick={() => canNext && onPageChange?.(page + 1)}
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </IconButton>
      </div>
    </nav>
  );
}

export default Pagination;