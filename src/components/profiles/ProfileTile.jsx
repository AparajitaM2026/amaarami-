import { Lock, Pencil } from "lucide-react";
import { AvatarArt } from "@/components/profiles/AvatarArt";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/**
 * One avatar tile in "Who's watching?" / "Manage profiles": 112 px on mobile,
 * 160 px on desktop, square artwork with a 4 px radius and a 2 px accent border
 * on hover (and while selected). The PIN lock is a badge on the artwork's top
 * end corner so it never covers the name.
 */
export function ProfileTile({ profile, selected = false, onSelect, onEdit }) {
  const avatarUrl = profile.avatar_url || profile.avatar?.image_url;

  return (
    <div className="flex w-[112px] flex-col items-center gap-2 sm:w-40">
      <div className="relative w-full">
        <button
          type="button"
          onClick={() => onSelect?.(profile)}
          aria-label={profile.name}
          className={cn(
            "block aspect-square w-full overflow-hidden rounded-card border-2 bg-surface-elevated transition-colors duration-150",
            selected ? "border-brand" : "border-transparent hover:border-brand",
          )}
        >
          <AvatarArt url={avatarUrl} name={profile.name} className="text-d4" />
        </button>

        {profile.pin_set ? (
          <span className="pointer-events-none absolute end-1.5 top-1.5 rounded-full bg-background/85 p-1 text-ink">
            <Lock className="h-3 w-3" aria-hidden="true" />
          </span>
        ) : null}

        {onEdit ? (
          <button
            type="button"
            onClick={() => onEdit(profile)}
            aria-label={t("profiles.edit")}
            className="absolute bottom-1.5 end-1.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-background/85 text-ink transition-colors duration-150 hover:bg-brand hover:text-brand-on"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <div className="flex w-full flex-col items-center gap-1">
        <span className="w-full truncate text-center text-sm font-medium text-ink">{profile.name}</span>
        {profile.is_kids ? (
          <span className="rounded-full bg-info/20 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-info">
            {t("profiles.kids_badge")}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export default ProfileTile;