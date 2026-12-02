import { channelGradient, channelInitials } from "@/components/subscriber/live/channelArt";

/** How the channel's logo reads on the dark tile it appears in. */
export function LogoPreviewTile({ name, logo }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-line bg-surface-elevated p-3">
        {logo ? (
          <img src={logo} alt="" className="h-full w-full object-contain" />
        ) : (
          <span
            aria-hidden="true"
            className="flex h-full w-full items-center justify-center rounded-xl font-display text-xl font-semibold text-ink"
            style={{ backgroundImage: channelGradient(name) }}
          >
            {channelInitials(name)}
          </span>
        )}
      </span>
      <p className="text-[12px] text-ink-subtle">
        Preview on a dark tile — this is the tile used by the Live TV rows.
        {logo ? "" : " Without a logo the channel shows its initials like this."}
      </p>
    </div>
  );
}

export default LogoPreviewTile;