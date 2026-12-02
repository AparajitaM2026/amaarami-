import {
  Tooltip as RadixTooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/** Single tooltip for short explanations. Focusable children work as-is. */
export function Tooltip({ content, children, side = "top", className }) {
  return (
    <TooltipProvider delayDuration={200}>
      <RadixTooltip>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent
          side={side}
          className={cn("border-line bg-surface-elevated text-[12px] text-ink", className)}
        >
          {content}
        </TooltipContent>
      </RadixTooltip>
    </TooltipProvider>
  );
}

export default Tooltip;