import { Image } from "@/components/ui/image";
import { cn } from "@/lib/utils";

const GRADIENTS = [
  "linear-gradient(150deg, #1b2430 0%, #12151c 55%, #0b0b0f 100%)",
  "linear-gradient(150deg, #262019 0%, #161410 55%, #0b0b0f 100%)",
  "linear-gradient(150deg, #1d2133 0%, #13151f 55%, #0b0b0f 100%)",
  "linear-gradient(150deg, #241d2a 0%, #15121a 55%, #0b0b0f 100%)",
  "linear-gradient(150deg, #17251f 0%, #111614 55%, #0b0b0f 100%)",
  "linear-gradient(150deg, #2a2320 0%, #171412 55%, #0b0b0f 100%)",
];

function hash(text = "") {
  let value = 0;
  for (let index = 0; index < text.length; index += 1) {
    value = (value * 31 + text.charCodeAt(index)) % 9973;
  }
  return value;
}

/**
 * Neutral gradient artwork used wherever a real still is not available yet.
 * Deterministic from the title, so the same title always looks the same.
 */
export function ArtworkPlaceholder({ title = "", imageUrl, className, compact = false }) {
  if (imageUrl) {
    return (
      <Image
        src={imageUrl}
        alt={title}
        fittingType="fill"
        className={cn("h-full w-full", className)}
      />
    );
  }

  const gradient = GRADIENTS[hash(title) % GRADIENTS.length];

  return (
    <div
      aria-hidden="true"
      className={cn("relative h-full w-full overflow-hidden", className)}
      style={{ backgroundImage: gradient }}
    >
      <div className="absolute inset-0 bg-[radial-gradient(120%_80%_at_20%_0%,rgba(255,255,255,0.12),transparent_60%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(90%_60%_at_100%_100%,rgba(242,169,0,0.10),transparent_65%)]" />
      <div className="absolute inset-0 flex items-end p-3">
        <span
          className={cn(
            "font-display font-semibold uppercase leading-tight tracking-[0.12em] text-white/45",
            compact ? "text-[12px]" : "text-[13px]",
          )}
        >
          {title}
        </span>
      </div>
    </div>
  );
}

export default ArtworkPlaceholder;