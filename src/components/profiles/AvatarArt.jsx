import { Image } from "@/components/ui/image";
import { cn } from "@/lib/utils";

/** Fallback tints — one is picked from the name so a profile keeps its colour. */
const TONES = [
  "bg-brand/25 text-brand",
  "bg-info/25 text-info",
  "bg-dev/25 text-dev",
  "bg-success/25 text-success",
  "bg-warning/25 text-warning",
  "bg-danger/25 text-danger",
];

/**
 * The avatar image for a profile or an avatar record. A missing image becomes a
 * coloured square carrying the first letter, never a blank tile.
 */
export function AvatarArt({ url, name = "", className }) {
  if (url) {
    return <Image src={url} alt="" className={cn("h-full w-full", className)} fittingType="fill" />;
  }
  const label = String(name || "?").trim().slice(0, 1).toUpperCase() || "?";
  const seed = [...String(name)].reduce((sum, char) => sum + char.codePointAt(0), 0);
  const tone = TONES[seed % TONES.length];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex h-full w-full items-center justify-center font-display font-semibold",
        tone,
        className,
      )}
    >
      {label}
    </span>
  );
}

export default AvatarArt;