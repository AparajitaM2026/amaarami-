import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Radio } from "lucide-react";
import { Badge } from "@/components/ui/DsBadge";
import { useActiveProfile } from "@/components/profile/ActiveProfileContext";
import { LiveChannelStrip } from "@/components/subscriber/live/LiveChannelStrip";
import { liveService } from "@/services/liveService";
import { getLanguage, t } from "@/i18n";

/** Progress through the programme currently on air. */
function progressPercent(programme, nowMs) {
  if (!programme?.start_at || !programme?.end_at) return 0;
  const start = Date.parse(programme.start_at);
  const end = Date.parse(programme.end_at);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0;
  return Math.min(100, Math.max(0, ((nowMs - start) / (end - start)) * 100));
}

function timeRange(programme, locale) {
  const format = (iso) =>
    iso
      ? new Date(iso).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })
      : "";
  return `${format(programme?.start_at)} – ${format(programme?.end_at)}`;
}

/**
 * /live — the guide. Rows are channels; each shows what is on now and next.
 * Kids profiles only ever receive kids channels from the backend, so nothing
 * here needs to filter them again.
 */
export function LiveGuidePage() {
  const navigate = useNavigate();
  const { activeProfile } = useActiveProfile();
  const [category, setCategory] = useState("all");
  const locale = getLanguage() || "en";
  const nowMs = Date.now();

  const query = useQuery({
    queryKey: ["live", "guide", activeProfile?.id ?? ""],
    queryFn: () => liveService.guide({ profile_id: activeProfile?.id }),
  });

  const channels = Array.isArray(query.data?.channels) ? query.data.channels : [];
  const categories = Array.isArray(query.data?.categories) ? query.data.categories : [];
  const visible = useMemo(
    () => (category === "all" ? channels : channels.filter((row) => row.category === category)),
    [channels, category],
  );

  const accessLabel = (access) => {
    if (access === "subscribe") return t("live.subscribe_to_watch");
    if (access === "upgrade") return t("live.upgrade_to_watch");
    if (access === "restricted") return t("live.profile_restricted");
    return "";
  };

  const open = (channel) => {
    if (channel.access === "playable") {
      navigate({ to: "/live/$slug", params: { slug: channel.slug } });
      return;
    }
    navigate({ to: channel.access === "subscribe" ? "/signup" : "/plans" });
  };

  return (
    <div className="page-top page-x pb-16">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-d3 text-ink">{t("live.guide.title")}</h1>
          <p className="mt-1 text-sm text-ink-muted">{t("live.guide.subtitle")}</p>
        </div>
        {query.data?.kids_profile ? (
          <Badge variant="info">{t("live.kids_only")}</Badge>
        ) : null}
      </header>

      {channels.length ? (
        <div className="mt-5">
          <LiveChannelStrip
            className="-mx-4 sm:-mx-8 md:-mx-14"
            title={t("live.switch.title")}
            channels={channels}
          />
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCategory("all")}
          className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
            category === "all" ? "border-brand bg-brand text-brand-on" : "border-line bg-surface text-ink-muted hover:text-ink"
          }`}
        >
          {t("live.guide.all")}
        </button>
        {categories.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setCategory(key)}
            className={`rounded-full border px-3 py-1.5 text-sm capitalize transition-colors ${
              category === key ? "border-brand bg-brand text-brand-on" : "border-line bg-surface text-ink-muted hover:text-ink"
            }`}
          >
            {t(`live.category.${key}`)}
          </button>
        ))}
      </div>

      {query.isError ? (
        <p className="mt-6 rounded-field border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          {query.error?.message ?? t("live.guide.error")}
        </p>
      ) : null}

      <div className="mt-5 grid gap-3">
        {query.isLoading
          ? [0, 1, 2].map((key) => (
              <div key={key} className="h-[104px] animate-pulse rounded-card border border-line bg-surface" />
            ))
          : visible.map((channel) => (
              <button
                key={channel.id}
                type="button"
                onClick={() => open(channel)}
                className="grid w-full items-center gap-4 rounded-card border border-line bg-surface p-3 text-start transition-colors hover:border-white/20 hover:bg-surface-elevated sm:grid-cols-[auto_1fr_1fr] sm:p-4"
              >
                <span className="flex items-center gap-3">
                  {channel.logo ? (
                    <img src={channel.logo} alt="" className="h-12 w-12 rounded-sm object-cover" />
                  ) : (
                    <span className="flex h-12 w-12 items-center justify-center rounded-sm bg-white/10 text-ink-subtle">
                      <Radio className="h-5 w-5" aria-hidden="true" />
                    </span>
                  )}
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate font-medium text-ink">{channel.name}</span>
                      {channel.is_test ? (
                        <span className="shrink-0 rounded-full bg-dev px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-brand-on">
                          {t("live.test_badge")}
                        </span>
                      ) : null}
                    </span>
                    <span className="block text-[12px] text-ink-subtle">{t(`live.category.${channel.category}`)}</span>
                  </span>
                </span>

                <span className="min-w-0 border-line sm:border-s sm:ps-4">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm text-ink">
                      {channel.now?.title || t("live.guide.live_programming")}
                    </span>
                    <span className="keep-ltr shrink-0 text-[12px] text-ink-subtle">
                      {channel.now ? timeRange(channel.now, locale) : ""}
                    </span>
                  </span>
                  <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-white/10">
                    <span
                      className="block h-full rounded-full bg-brand"
                      style={{ width: `${progressPercent(channel.now, nowMs)}%` }}
                    />
                  </span>
                </span>

                <span className="min-w-0 border-line sm:border-s sm:ps-4">
                  {channel.access === "playable" ? (
                    <span className="block">
                      <span className="text-[12px] uppercase tracking-[0.06em] text-ink-subtle">{t("live.next")}</span>
                      <span className="block truncate text-sm text-ink-muted">
                        {channel.next?.title || "—"}
                      </span>
                      <span className="keep-ltr block text-[12px] text-ink-subtle">
                        {channel.next
                          ? new Date(channel.next.start_at).toLocaleTimeString(locale, {
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : ""}
                      </span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full border border-line px-3 py-1.5 text-[13px] text-ink-muted">
                      {accessLabel(channel.access)}
                    </span>
                  )}
                </span>
              </button>
            ))}
        {!query.isLoading && !visible.length ? (
          <p className="rounded-field border border-line bg-surface px-4 py-10 text-center text-sm text-ink-muted">
            {t("live.guide.empty")}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export default LiveGuidePage;