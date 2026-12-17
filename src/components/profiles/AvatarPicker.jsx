import { AvatarArt } from "@/components/profiles/AvatarArt";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { useAvatars } from "@/hooks/useAvatars";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/** Square avatar choices. A kids profile only sees kids-safe art. */
export function AvatarPicker({ value, onChange, kidsOnly = false }) {
  const query = useAvatars({ kidsOnly });
  const avatars = query.data?.items ?? [];

  if (query.isPending) {
    return (
      <div className="flex flex-wrap gap-2.5">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-16 w-16 rounded-card" />
        ))}
      </div>
    );
  }

  if (!avatars.length) {
    return <p className="text-[13px] text-ink-muted">{t("profiles.no_avatars")}</p>;
  }

  return (
    <div className="flex flex-wrap gap-2.5">
      {avatars.map((avatar) => (
        <button
          key={avatar.id}
          type="button"
          onClick={() => onChange(avatar.id, avatar.image_url)}
          aria-label={avatar.name}
          aria-pressed={value === avatar.id}
          className={cn(
            "h-16 w-16 overflow-hidden rounded-card border-2 transition-colors duration-150",
            value === avatar.id ? "border-brand" : "border-transparent hover:border-white/30",
          )}
        >
          <AvatarArt url={avatar.image_url} name={avatar.name} className="text-[18px]" />
        </button>
      ))}
    </div>
  );
}

export default AvatarPicker;