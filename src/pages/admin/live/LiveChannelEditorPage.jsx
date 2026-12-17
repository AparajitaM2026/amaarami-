import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  CheckCircle2,
  Play,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/DsFields";
import { Badge } from "@/components/ui/DsBadge";
import { LogoPreviewTile } from "@/components/admin/live/LogoPreviewTile";
import { useLiveChannel, useLiveMutations, useLiveOptions } from "@/hooks/useLiveAdmin";
import { liveAdminService } from "@/services/liveAdminService";
import {
  HEALTH_LABELS,
  LIVE_CATEGORY_LABELS,
  STATUS_LABELS,
  contractTone,
  formatSlot,
} from "@/components/admin/live/liveMeta";

/**
 * One channel: details, stream, licence, audience, guide and health.
 *
 * The activation checklist in the header is the backend's own list — the button
 * only turns usable when the same conditions pass server-side.
 */
const TABS = [
  { key: "details", label: "Details" },
  { key: "stream", label: "Stream" },
  { key: "rights", label: "Rights & contract" },
  { key: "health", label: "Health" },
];

const EMPTY_DRAFT = {
  name: "",
  slug: "",
  logo: "",
  description: "",
  category: "entertainment",
  sort_order: 0,
  stream_url: "",
  licensor_name: "",
  contract_ref: "",
  contract_start: "",
  contract_end: "",
  signed_confirmed_by: "",
  signed_confirmed_at: "",
};

function dateInput(iso) {
  return iso ? String(iso).slice(0, 10) : "";
}

function fromChannel(channel) {
  const draft = Object.fromEntries(Object.entries(EMPTY_DRAFT).map(([key, empty]) => [key, channel[key] ?? empty]));
  return { ...draft, contract_start: dateInput(channel.contract_start), contract_end: dateInput(channel.contract_end) };
}

function Section({ title, hint, children }) {
  return (
    <section className="rounded-card border border-line bg-surface p-5">
      <h2 className="font-display text-d4 text-ink">{title}</h2>
      {hint ? <p className="mt-1 text-[12px] text-ink-subtle">{hint}</p> : null}
      <div className="mt-4 grid gap-4">{children}</div>
    </section>
  );
}

function Field({ label, hint, children }) {
  return (
    <label className="grid gap-1.5">
      <span className="text-[12px] font-medium uppercase tracking-[0.05em] text-ink-subtle">{label}</span>
      {children}
      {hint ? <span className="text-[12px] text-ink-subtle">{hint}</span> : null}
    </label>
  );
}

export function LiveChannelEditorPage({ channelId }) {
  const isNew = channelId === "new";
  const navigate = useNavigate();
  const options = useLiveOptions();
  const channelQuery = useLiveChannel(channelId);
  const data = channelQuery.data;
  const channel = data?.channel ?? null;
  const { save, activate, suspend, testStream } = useLiveMutations();

  const [tab, setTab] = useState("details");
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState(null);
  const [testResult, setTestResult] = useState(null);
  const [suspendOpen, setSuspendOpen] = useState(false);
  const [suspendReason, setSuspendReason] = useState("");

  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (channel && !loaded) {
      setDraft(fromChannel(channel));
      setLoaded(true);
    }
  }, [channel, loaded]);

  const setField = (key, value) => setDraft((previous) => ({ ...previous, [key]: value }));

  const canManage = options.data?.can_manage !== false;
  const canActivate = options.data?.can_activate === true;
  const checklist = channel?.checklist ?? { items: [], missing: [], ready: false };

  const run = async (work, successText) => {
    setMessage(null);
    try {
      const result = await work();
      if (successText) setMessage({ kind: "ok", text: successText });
      return result;
    } catch (error) {
      setMessage({ kind: "error", text: error?.message ?? "That did not work." });
      return null;
    }
  };

  const onSave = async () => {
    const payload = {
      ...draft,
      channel_id: isNew ? undefined : channelId,
      contract_start: draft.contract_start ? `${draft.contract_start}T00:00:00Z` : "",
      contract_end: draft.contract_end ? `${draft.contract_end}T00:00:00Z` : "",
    };
    const result = await run(() => save.mutateAsync(payload), "Channel saved.");
    if (result?.channel && isNew) {
      setLoaded(false);
      navigate({ to: "/admin/content/live-channels/$channelId", params: { channelId: result.channel.id } });
    }
  };

  const onActivate = () =>
    run(async () => {
      await activate.mutateAsync(channelId);
      setMessage({ kind: "ok", text: "Channel activated." });
    });

  const onSuspend = () =>
    run(async () => {
      await suspend.mutateAsync({ channelId, reason: suspendReason });
      setSuspendOpen(false);
      setSuspendReason("");
      setMessage({ kind: "ok", text: "Channel suspended." });
    });

  const onTestStream = () =>
    run(async () => {
      const result = await testStream.mutateAsync(draft.stream_url);
      setTestResult(result);
      return result;
    });

  const onCheckNow = async () => {
    setChecking(true);
    await run(async () => {
      const result = await liveAdminService.checkNow(channelId);
      setMessage({ kind: "ok", text: `Checked: ${result?.results?.[0]?.result ?? "done"}.` });
      await channelQuery.refetch();
    });
    setChecking(false);
  };

  const statusBadge = channel ? (
    <Badge variant={channel.status === "active" ? "success" : channel.status === "suspended" ? "danger" : "neutral"}>
      {STATUS_LABELS[channel.status] ?? channel.status}
    </Badge>
  ) : null;

  return (
    <div className="pb-10">
      <Link to="/admin/content/live-channels" className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Live channels
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-d3 text-ink">{isNew ? "New channel" : draft.name || "Channel"}</h1>
            {statusBadge}
          </div>
          {channel ? (
            <p className="mt-1 text-[12px] text-ink-muted">
              {contractTone(channel.contract_days_left, channel.contract_end).label} ·{" "}
              {HEALTH_LABELS[channel.health_status] ?? "Not checked"} · {channel.viewers_today ?? 0} viewers today
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={onSave} loading={save.isPending} disabled={!canManage}>
            Save
          </Button>
          {!isNew && canActivate && channel?.status !== "active" ? (
            <Button onClick={onActivate} loading={activate.isPending} disabled={!checklist.ready}>
              Activate
            </Button>
          ) : null}
          {!isNew && canManage && channel?.status === "active" ? (
            <Button variant="danger" onClick={() => setSuspendOpen(true)}>
              Suspend
            </Button>
          ) : null}
        </div>
      </div>

      {message ? (
        <p
          className={`mt-4 rounded-field border px-4 py-3 text-sm ${
            message.kind === "ok"
              ? "border-success/40 bg-success/10 text-success"
              : "border-danger/40 bg-danger/10 text-danger"
          }`}
        >
          {message.text}
        </p>
      ) : null}

      {suspendOpen ? (
        <div className="mt-4 grid gap-2 rounded-field border border-danger/40 bg-danger/10 p-4">
          <span className="text-sm text-ink">Why is this channel being suspended?</span>
          <Input
            aria-label="Suspension reason"
            value={suspendReason}
            onChange={(event) => setSuspendReason(event.target.value)}
          />
          <div className="flex gap-2">
            <Button variant="danger" onClick={onSuspend} disabled={!suspendReason.trim()} loading={suspend.isPending}>
              Suspend channel
            </Button>
            <Button variant="ghost" onClick={() => setSuspendOpen(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      {!isNew ? (
        <div className="mt-5 rounded-card border border-line bg-surface p-4">
          <p className="text-[12px] font-medium uppercase tracking-[0.05em] text-ink-subtle">Activation checklist</p>
          <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
            {checklist.items.map((item) => (
              <li key={item.key} className="flex items-center gap-1.5">
                {item.ok ? (
                  <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
                ) : (
                  <XCircle className="h-4 w-4 text-danger" aria-hidden="true" />
                )}
                <span className={item.ok ? "text-ink-muted" : "text-ink"}>
                  {CHECKLIST_LABELS[item.key] ?? item.key}
                  {item.optional ? " (recommended)" : ""}
                </span>
              </li>
            ))}
          </ul>
          {!checklist.ready ? (
            <p className="mt-2 text-[12px] text-ink-subtle">
              Run a health check first: the channel can go live once its stream answers.
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-1 border-b border-line">
        {TABS.map((entry) => (
          <button
            key={entry.key}
            type="button"
            onClick={() => setTab(entry.key)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm transition-colors ${
              tab === entry.key
                ? "border-brand text-ink"
                : "border-transparent text-ink-muted hover:text-ink"
            }`}
          >
            {entry.label}
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {tab === "details" ? (
          <Section title="Details" hint="How the channel appears in the guide.">
            <Field label="Name">
              <Input value={draft.name} onChange={(event) => setField("name", event.target.value)} />
            </Field>
            <Field label="Address" hint="The channel opens at /live/address. Left empty it follows the name.">
              <Input value={draft.slug} onChange={(event) => setField("slug", event.target.value)} />
            </Field>
            <Field
              label="Logo URL"
              hint="Square PNG or SVG with transparent background, at least 512×512 px. Use the channel's light/white logo version for dark backgrounds."
            >
              <Input value={draft.logo} onChange={(event) => setField("logo", event.target.value)} />
            </Field>
            <LogoPreviewTile name={draft.name} logo={draft.logo} />
            <Field label="Description">
              <Textarea rows={3} value={draft.description} onChange={(event) => setField("description", event.target.value)} />
            </Field>
            <Field label="Category">
              <Select
                ariaLabel="Category"
                value={draft.category}
                onValueChange={(value) => setField("category", value)}
                options={Object.entries(LIVE_CATEGORY_LABELS).map(([value, label]) => ({ value, label }))}
              />
            </Field>
            <Field label="Order in the guide">
              <Input
                type="number"
                value={draft.sort_order}
                onChange={(event) => setField("sort_order", Number(event.target.value))}
              />
            </Field>
          </Section>
        ) : null}

        {tab === "stream" ? (
          <Section title="Stream" hint="The HLS link the player opens.">
                <Field label="Stream URL" hint="An https HLS playlist (.m3u8). Browsers block http:// links on our site.">
                  <Input
                    value={draft.stream_url}
                    placeholder="https://…/master.m3u8"
                    disabled={!canManage}
                    onChange={(event) => setField("stream_url", event.target.value)}
                  />
                </Field>

                <div className="flex items-center gap-2">
                  <Button variant="secondary" onClick={onTestStream} loading={testStream.isPending} disabled={!draft.stream_url}>
                    <Play className="h-4 w-4" aria-hidden="true" />
                    Test stream
                  </Button>
                </div>

                {testResult ? (
                  <div
                    className={`rounded-field border px-3 py-2 text-[13px] ${
                      testResult.result === "ok"
                        ? "border-success/40 bg-success/10 text-success"
                        : testResult.result === "degraded"
                          ? "border-warning/40 bg-warning/10 text-warning"
                          : "border-danger/40 bg-danger/10 text-danger"
                    }`}
                  >
                    {HEALTH_LABELS[testResult.result] ?? testResult.result} · HTTP {testResult.http_status} ·{" "}
                    {testResult.latency_ms} ms
                    {testResult.message ? ` — ${testResult.message}` : ""}
                  </div>
                ) : null}
                <p className="text-[12px] text-ink-subtle">
                  The test runs from our server, so it cannot detect browser playback (CORS) problems.
                </p>
          </Section>
        ) : null}

        {tab === "rights" ? (
          <Section title="Rights & contract" hint="Keep the licence details here, so you can show that the channel may be streamed.">
            <Field label="Licensor">
              <Input
                value={draft.licensor_name}
                placeholder="Company that gave the rights"
                onChange={(event) => setField("licensor_name", event.target.value)}
              />
            </Field>
            <Field label="Contract reference">
              <Input value={draft.contract_ref} onChange={(event) => setField("contract_ref", event.target.value)} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Contract start">
                <Input type="date" value={draft.contract_start} onChange={(event) => setField("contract_start", event.target.value)} />
              </Field>
              <Field label="Contract end">
                <Input type="date" value={draft.contract_end} onChange={(event) => setField("contract_end", event.target.value)} />
              </Field>
            </div>
            <Checkbox
              label="I confirm a signed contract is on file for this channel"
              checked={Boolean(draft.signed_confirmed_at)}
              onCheckedChange={(checked) => {
                setField("signed_confirmed_at", checked ? new Date().toISOString() : "");
                setField("signed_confirmed_by", checked ? draft.signed_confirmed_by || "Staff confirmation" : "");
              }}
            />
            {draft.signed_confirmed_at ? (
              <p className="text-[12px] text-ink-subtle">
                Confirmed by {draft.signed_confirmed_by} on {formatSlot(draft.signed_confirmed_at, "UTC")} UTC
              </p>
            ) : null}
          </Section>
        ) : null}

        {tab === "health" ? (
          <Section title="Health" hint="Server-side checks only — browser CORS problems never appear here.">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={channel?.health_status === "ok" ? "success" : channel?.health_status === "degraded" ? "warning" : channel?.health_status === "down" ? "danger" : "neutral"}>
                {HEALTH_LABELS[channel?.health_status] ?? "Not checked"}
              </Badge>
              <span className="text-[12px] text-ink-subtle">
                {channel?.last_checked_at ? `Last checked ${formatSlot(channel.last_checked_at, "UTC")} UTC` : "Never checked"}
              </span>
              <Button size="sm" variant="secondary" onClick={onCheckNow} loading={checking} disabled={isNew}>
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Check now
              </Button>
            </div>
            {channel?.last_error ? <p className="text-[12px] text-danger">{channel.last_error}</p> : null}
            <ul className="divide-y divide-line/60 text-sm">
              {(data?.checks ?? []).map((check) => (
                <li key={check.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-ink-muted">{formatSlot(check.checked_at, "UTC")} UTC</span>
                  <span className="flex items-center gap-2">
                    <Badge variant={check.result === "ok" ? "success" : check.result === "degraded" ? "warning" : "danger"}>
                      {HEALTH_LABELS[check.result] ?? check.result}
                    </Badge>
                    <span className="text-[12px] text-ink-subtle">
                      {check.http_status || "—"} · {check.latency_ms} ms
                    </span>
                  </span>
                </li>
              ))}
              {!(data?.checks ?? []).length ? <li className="py-2 text-ink-subtle">No checks yet.</li> : null}
            </ul>
          </Section>
        ) : null}
      </div>
    </div>
  );
}

const CHECKLIST_LABELS = {
  licensor: "Licensor named",
  contract_dates: "Contract in date",
  signed: "Signed confirmation",
  manifest: "Stream answers",
};

export default LiveChannelEditorPage;