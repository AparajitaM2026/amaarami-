import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const SIZES = {
  sm: "max-w-md",
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
};

/** Centered modal with a title, optional description and footer slot. */
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  footer,
  size = "md",
  className,
  children,
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "rounded-modal border-line bg-surface-elevated p-6 text-ink shadow-2xl",
          SIZES[size],
          className,
        )}
      >
        <DialogHeader className="space-y-1.5 text-start">
          <DialogTitle className="font-display text-[20px] font-semibold text-ink">
            {title}
          </DialogTitle>
          {description ? (
            <DialogDescription className="text-sm text-ink-muted">{description}</DialogDescription>
          ) : null}
        </DialogHeader>
        {children}
        {footer ? <DialogFooter className="gap-2">{footer}</DialogFooter> : null}
      </DialogContent>
    </Dialog>
  );
}

export default Modal;