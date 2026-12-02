import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

export function Skeleton({ className, ...props }) {
  return (
    <div
      aria-hidden="true"
      className={cn("shimmer rounded-md", className)}
      {...props}
    />
  );
}

export function Spinner({ className, size = 20, label }) {
  return (
    <Loader2
      role="status"
      aria-label={label || t("common.loading")}
      style={{ height: size, width: size }}
      className={cn("animate-spin text-brand", className)}
    />
  );
}

export default Skeleton;
