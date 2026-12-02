import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

/** Side drawer built on the sheet primitive. */
const SHEET_SIDES = {
  end: "right",
  start: "left",
  right: "right",
  left: "left",
  top: "top",
  bottom: "bottom",
};

export function Drawer({
  open,
  onOpenChange,
  title,
  description,
  footer,
  side = "end",
  className,
  children,
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={SHEET_SIDES[side] ?? "right"}
        className={cn(
          "flex flex-col border-line bg-surface-elevated p-6 text-ink sm:max-w-md",
          className,
        )}
      >
        <SheetHeader className="space-y-1 text-start">
          <SheetTitle className="font-display text-[18px] font-semibold text-ink">{title}</SheetTitle>
          {description ? (
            <SheetDescription className="text-sm text-ink-muted">{description}</SheetDescription>
          ) : null}
        </SheetHeader>
        <div className="flex-1 overflow-y-auto py-2">{children}</div>
        {footer ? <SheetFooter className="gap-2">{footer}</SheetFooter> : null}
      </SheetContent>
    </Sheet>
  );
}

export default Drawer;