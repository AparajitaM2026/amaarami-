import { brand } from "@/config/brand";
import wordmarkPng from "@/assets/brand/logo-wordmark.png";
import { cn } from "@/lib/utils";

/** The AmaarAmi wordmark logo (round mark + name), as supplied by the brand. */
export function BrandLogo({ className }) {
  return (
    <img
      src={wordmarkPng}
      alt={brand.app_name}
      width="482"
      height="150"
      draggable="false"
      className={cn("h-8 w-auto select-none sm:h-9", className)}
    />
  );
}

export default BrandLogo;
