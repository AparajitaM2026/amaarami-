import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { channelGradient, channelInitials } from "@/components/subscriber/live/channelArt";
import { cn } from "@/lib/utils";
import { getLanguage, t } from "@/i18n";

const TILE_WIDTH = "w-[76px] sm:w-[88px] md:w-[112px]";

/**
 * One channel logo tile: square, dark, the logo contained and never cropped.
 * A red LIVE dot marks a playable channel, a lock marks one this profile may
 * not watch, and its message is written under the tile rather than the
 * programme, so nothing here can lead to a broken player.
 */
export function LiveChannelTile({ item, current = false, onOpen }) {
  const [range, setRange] = useState("");

  const name = item?.name ?? "";
  const playable = !item?.access || item.access === "playable";
  const programme = item?.now?.title || t("live.guide.live_programming");
  const accessMessage =
    item?.access === "subscribe"
      ? t("live.subscribe_to_watch")
      : item?.access === "upgrade"
        ? t("live.upgrade_to_watch")
        : item?.access === "restricted"
          ? t("live.profile_restricted")
          : "";

  // Times are formatted after mount: the row is server-rendered and "now" must
  // not differ between the server and the first client render.
  useEffect(() => {
    const start = Date.parse(item?.now?.start_at ?? "");
    const end = Date.parse(item?.now?.end_at ?? "");
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return;
    const format = (value) =>
      new Date(value).toLocaleTimeString(getLanguage() || "en", {
        hour: "2-digit",
        minute: "2-digit",
      });
    setRange(`${format(start)} – ${format(end)}`);
  }, [item?.now?.start_at, item?.now?.end_at]);

  const tooltip = playable
    ? range
      ? t("live.channel_row.now_tooltip", { programme, range })
      : t("live.channel_row.now_only", { programme })
    : accessMessage;

  return (
    <button
      type="button"
      onClick={onOpen}
      title={tooltip}
      aria-label={t("live.channel_row.aria", { channel: name, programme })}
      aria-current={current ? "true" : undefined}
      className={cn(
        TILE_WIDTH,
        "group/tile shrink-0 snap-item text-start",
      )}
    >
      <span
        className={cn(
          "relative flex aspect-square items-center justify-center overflow-hidden rounded-2xl border bg-surface-elevated p-2.5 transition-all duration-150 ease-out",
          "group-hover/tile:scale-[1.05] group-hover/tile:border-brand/60",
          "group-hover/tile:shadow-[0_0_0_2px_var(--color-accent),0_0_28px_-6px_var(--color-accent)]",
          current ? "border-brand/70 shadow-[0_0_0_2px_var(--color-accent)]" : "border-line",
        )}
      >
        {item?.logo ? (
          <img
            src={item.logo}
            alt=""
            loading="lazy"
            className="h-full w-full object-contain"
          />
        ) : (
          <span
            aria-hidden="true"
            className="flex h-full w-full items-center justify-center rounded-xl font-display text-[20px] font-semibold text-ink"
            style={{ backgroundImage: channelGradient(name) }}
          >
            {channelInitials(name)}
          </span>
        )}

        {playable ? (
          <span className="absolute start-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-danger px-1.5 py-0.5 text-[10px] font-semibold uppercase leading-none tracking-[0.06em] text-white">
            <span className="h-1 w-1 rounded-full bg-white" aria-hidden="true" />
            {t("live.live")}
          </span>
        ) : (
          <span className="absolute end-1.5 bottom-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/75 text-ink">
            <Lock className="h-3 w-3" aria-hidden="true" />
          </span>
        )}

        {item?.is_test ? (
          <span className="absolute end-1.5 top-1.5 rounded-full bg-dev px-1 py-0.5 text-[9px] font-semibold uppercase leading-none tracking-[0.06em] text-brand-on">
            {t("live.channel_row.test_short")}
          </span>
        ) : null}
      </span>

      <span
        className={cn(
          "mt-1.5 block truncate text-[12px] font-medium",
          current ? "text-brand" : "text-ink",
        )}
      >
        {name}
      </span>
      {playable ? (
        <span className="mt-0.5 block truncate text-[12px] text-ink-muted md:hidden">{programme}</span>
      ) : (
        <span className="mt-0.5 block truncate text-[12px] text-ink-subtle">{accessMessage}</span>
      )}
    </button>
  );
}

export default LiveChannelTile;