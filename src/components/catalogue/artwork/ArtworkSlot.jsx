import { Image as ImageIcon, Upload } from "lucide-react";
import { Image } from "@/components/ui/image";
import { Button } from "@/components/ui/DsButton";
import { Badge } from "@/components/ui/DsBadge";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/** One artwork slot: its primary image, the size it must be, and an upload button. */
export function ArtworkSlot({ slot, primary, canEdit, onUpload }) {
  const requirement = `${slot.ratioLabel ? `${slot.ratioLabel} · ` : ""}${slot.minWidth}${
    slot.minHeight ? ` × ${slot.minHeight}` : "+"
  } px`;

  return (
    <div className="rounded-card border border-line bg-surface p-3">
      <div className="flex min-h-[20px] items-center justify-between gap-2">
        <span className="text-[12px] font-medium uppercase tracking-[0.06em] text-ink-muted">
          {t(slot.labelKey)}
        </span>
        {primary?.is_primary ? (
          <Badge variant="success">{t("catalogue.artwork.primary")}</Badge>
        ) : null}
      </div>

      <div
        className={cn(
          "mx-auto mt-2 flex items-center justify-center overflow-hidden rounded-card border border-line bg-black/50",
          slot.boxClass,
          slot.sizeClass,
        )}
      >
        {primary ? (
          <Image
            src={primary.image_url}
            alt={t(slot.labelKey)}
            fittingType="fill"
            className="h-full w-full object-cover"
          />
        ) : (
          <ImageIcon className="h-6 w-6 text-ink-subtle" aria-hidden="true" />
        )}
      </div>

      <p className="mt-2 truncate text-[12px] text-ink-subtle">
        {primary
          ? t("catalogue.artwork.dimensions", {
              width: primary.width ?? "?",
              height: primary.height ?? "?",
            })
          : requirement}
      </p>
      {primary?.language_code ? (
        <p className="text-[12px] text-ink-subtle">{primary.language_code}</p>
      ) : null}

      <Button
        size="sm"
        variant="secondary"
        className="mt-2 w-full"
        disabled={!canEdit}
        onClick={onUpload}
      >
        <Upload className="h-4 w-4" aria-hidden="true" />
        {t(primary ? "catalogue.artwork.replace" : "catalogue.artwork.upload")}
      </Button>
    </div>
  );
}

export default ArtworkSlot;