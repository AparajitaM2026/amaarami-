import { useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Plus, Radio } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { Input, Select } from "@/components/ui/DsFields";
import { Badge } from "@/components/ui/DsBadge";
import { useLiveChannels, useLiveOptions } from "@/hooks/useLiveAdmin";
import { LIVE_CATEGORY_LABELS, HEALTH_LABELS, STATUS_LABELS, contractTone } from "@/components/admin/live/liveMeta";

/**
 * Admin → Content → Live channels.
 * Contract end turns amber at 30 days and red once expired.
 */
export function LiveChannelsPage() {
  const navigate = useNavigate();
  const [filters, setFilters] = useState({ q: "", status: "", category: "", health: "" });
  const options = useLiveOptions();
  const list = useLiveChannels(filters);

  const rows = list.data?.channels ?? [];
  const canManage = options.data?.can_manage !== false;

  const statusOptions = useMemo(
    () => [{ value: "", label: "All statuses" }, ...(options.data?.statuses ?? []).map((value) => ({ value, label: STATUS_LABELS[value] ?? value }))],
    [options.data],
  );
  const categoryOptions = useMemo(
    () => [{ value: "", label: "All categories" }, ...(options.data?.categories ?? []).map((value) => ({ value, label: LIVE_CATEGORY_LABELS[value] ?? value }))],
    [options.data],
  );
  const healthOptions = useMemo(
    () => [{ value: "", label: "Any health" }, ...Object.entries(HEALTH_LABELS).map(([value, label]) => ({ value, label }))],
    [],
  );

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-d3 text-ink">Live channels</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Live TV on the site. Streams are checked every 15 minutes.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            disabled={!canManage}
            onClick={() =>
              navigate({ to: "/admin/content/live-channels/$channelId", params: { channelId: "new" } })
            }
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New channel
          </Button>
        </div>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input
          aria-label="Search channels"
          placeholder="Search by name"
          value={filters.q}
          onChange={(event) => setFilters({ ...filters, q: event.target.value })}
        />
        <Select
          ariaLabel="Filter by status"
          value={filters.status}
          onValueChange={(value) => setFilters({ ...filters, status: value })}
          options={statusOptions}
        />
        <Select
          ariaLabel="Filter by category"
          value={filters.category}
          onValueChange={(value) => setFilters({ ...filters, category: value })}
          options={categoryOptions}
        />
        <Select
          ariaLabel="Filter by health"
          value={filters.health}
          onValueChange={(value) => setFilters({ ...filters, health: value })}
          options={healthOptions}
        />
      </div>

      {list.isError ? (
        <p className="mt-6 rounded-field border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          {list.error?.message ?? "The channels could not be loaded."}
        </p>
      ) : null}

      <div className="mt-6 overflow-x-auto rounded-card border border-line bg-surface">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-line text-[12px] uppercase tracking-[0.06em] text-ink-subtle">
            <tr>
              <th className="px-4 py-3 font-medium">Channel</th>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Health</th>
              <th className="px-4 py-3 font-medium">Contract ends</th>
              <th className="px-4 py-3 text-end font-medium">Viewers today</th>
            </tr>
          </thead>
          <tbody>
            {list.isLoading ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-ink-muted">
                  Loading channels…
                </td>
              </tr>
            ) : null}
            {!list.isLoading && !rows.length ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-ink-muted">
                  No channels match.
                </td>
              </tr>
            ) : null}
            {rows.map((channel) => {
              const tone = contractTone(channel.contract_days_left, channel.contract_end);
              return (
                <tr key={channel.id} className="border-b border-line/60 last:border-0 hover:bg-white/5">
                  <td className="px-4 py-3">
                    <Link
                      to="/admin/content/live-channels/$channelId"
                      params={{ channelId: channel.id }}
                      className="flex items-center gap-3"
                    >
                      {channel.logo ? (
                        <img src={channel.logo} alt="" className="h-9 w-9 rounded-sm object-cover" />
                      ) : (
                        <span className="flex h-9 w-9 items-center justify-center rounded-sm bg-white/10 text-ink-subtle">
                          <Radio className="h-4 w-4" aria-hidden="true" />
                        </span>
                      )}
                      <span>
                        <span className="block font-medium text-ink">{channel.name}</span>
                        <span className="block text-[12px] text-ink-subtle">/{channel.slug}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">
                    {LIVE_CATEGORY_LABELS[channel.category] ?? channel.category}
                  </td>
                  <td className="px-4 py-3">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={channel.status === "active" ? "success" : channel.status === "suspended" ? "danger" : "neutral"}>
                        {STATUS_LABELS[channel.status] ?? channel.status}
                      </Badge>
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={channel.health_status === "ok" ? "success" : channel.health_status === "degraded" ? "warning" : channel.health_status === "down" ? "danger" : "neutral"}>
                      {HEALTH_LABELS[channel.health_status] ?? "Unknown"}
                    </Badge>
                  </td>
                  <td className={`px-4 py-3 ${tone.className}`}>{tone.label}</td>
                  <td className="px-4 py-3 text-end text-ink">{channel.viewers_today ?? 0}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default LiveChannelsPage;