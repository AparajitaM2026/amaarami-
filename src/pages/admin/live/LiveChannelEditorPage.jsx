import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { Checkbox, Input, Select, Switch, Textarea } from "@/components/ui/DsFields";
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
  { key: "availability", label: "Availability" },
  { key: "guide", label: "Guide" },
  { key: "health", label: "Health" },
];

const EMPTY_DRAFT = {
  name: "",
  slug: "",
  logo: "",
  logo_on_light: "",
  description: "",
  category: "entertainment",
  language_id: "",
  origin_country: "",
  sort_order: 0,
  is_kids: false,
  maturity_rating_id: "",
  min_plan_tier: 1,
  allowed_countries: [],
  blocked_countries: [],
  stream_url: "",
  backup_stream_url: "",
  stream_type: "fixed",
  token_config: { method: "query_hmac_sha256", param_name: "token", expiry_seconds: 300, secret_name: "" },
  licensor_id: "",
  contract_ref: "",
  contract_start: "",
  contract_end: "",
  agreement_file: "",
  signed_confirmed_by: "",
  signed_confirmed_at: "",
  is_test: false,
};

const TIMEZONES =
  typeof Intl !== "undefined" && typeof Intl.supportedValuesOf === "function"
    ? Intl.supportedValuesOf("timeZone")
    : ["UTC"];

function dateInput(iso) {
  return iso ? String(iso).slice(0, 10) : "";
}

function fromChannel(channel) {
  return {
    ...EMPTY_DRAFT,
    ...channel,
    contract_start: dateInput(channel.contract_start),
    contract_end: dateInput(channel.contract_end),
    token_config: channel.token_config ?? EMPTY_DRAFT.token_config,
    min_plan_tier: Number(channel.min_plan_tier ?? 1),
    sort_order: Number(channel.sort_order ?? 0),
  };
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

function CountryPicker({ title, hint, value, onChange, countries }) {
  const [filter, setFilter] = useState("");
  const [text, setText] = useState(value.join(", "));

  if (!countries.length) {
    return (
      <Field label={title} hint={hint}>
        <Input
          value={text}
          placeholder="IN, LK, BD"
          onChange={(event) => {
            setText(event.target.value);
            onChange(
              event.target.value
                .split(",")
                .map((code) => code.trim().toUpperCase())
                .filter(Boolean),
            );
          }}
        />
      </Field>
    );
  }

  const visible = countries.filter((code) => code.toLowerCase().includes(filter.toLowerCase()));
  const toggle = (code) =>
    onChange(value.includes(code) ? value.filter((item) => item !== code) : [...value, code]);

  return (
    <div className="grid gap-2">
      <span className="text-[12px] font-medium uppercase tracking-[0.05em] text-ink-subtle">{title}</span>
      <Input
        aria-label={`Filter ${title}`}
        placeholder="Filter countries"
        value={filter}
        onChange={(event) => setFilter(event.target.value)}
      />
      <div className="max-h-44 overflow-y-auto rounded-field border border-line bg-bg p-2">
        <div className="grid gap-1 sm:grid-cols-3">
          {visible.map((code) => (
            <Checkbox
              key={code}
              label={code}
              checked={value.includes(code)}
              onCheckedChange={() => toggle(code)}
            />
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between text-[12px] text-ink-subtle">
        <span>{hint}</span>
        {value.length ? (
          <button type="button" className="text-brand" onClick={() => onChange([])}>
            Clear
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function LiveChannelEditorPage({ channelId }) {
  const isNew = channelId === "new";
  const navigate = useNavigate();
  const options = useLiveOptions();
  const channelQuery = useLiveChannel(channelId);
  const data = channelQuery.data;
  const channel = data?.channel ?? null;
  const { save, activate, suspend, testStream, epgUpsert, epgDelete, epgImport } = useLiveMutations();

  const [tab, setTab] = useState("details");
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState(null);
  const [editingStream, setEditingStream] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [suspendOpen, setSuspendOpen] = useState(false);
  const [suspendReason, setSuspendReason] = useState("");

  // Guide state
  const [timeZone, setTimeZone] = useState("UTC");
  const [slot, setSlot] = useState({ title: "", start_local: "", end_local: "", description: "", genre: "" });
  const [importState, setImportState] = useState({ open: false, format: "csv", content: "", preview: null, errors: [] });
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (channel && !loaded) {
      setDraft(fromChannel(channel));
      setLoaded(true);
    }
  }, [channel, loaded]);

  useEffect(() => {
    if (!isNew && channel?.timezone_hint) setTimeZone(channel.timezone_hint);
  }, [channel, isNew]);

  const setField = (key, value) => setDraft((previous) => ({ ...previous, [key]: value }));
  const setToken = (key, value) =>
    setDraft((previous) => ({ ...previous, token_config: { ...previous.token_config, [key]: value } }));

  const planOptions = useMemo(
    () =>
      (options.data?.plans ?? []).map((plan) => ({
        value: String(plan.tier_rank),
        label: `${plan.name} (tier ${plan.tier_rank})`,
      })),
    [options.data],
  );
  const licensorOptions = useMemo(
    () => [
      { value: "", label: "Choose a licensor" },
      ...(options.data?.licensors ?? []).map((row) => ({ value: row.id, label: row.name })),
    ],
    [options.data],
  );
  const ratingOptions = useMemo(
    () => [
      { value: "", label: "Not set" },
      ...(options.data?.ratings ?? []).map((row) => ({ value: row.id, label: `${row.name} (${row.min_age}+)` })),
    ],
    [options.data],
  );
  const languageOptions = useMemo(
    () => [
      { value: "", label: "Not set" },
      ...(options.data?.languages ?? []).map((row) => ({ value: row.id, label: row.name })),
    ],
    [options.data],
  );
  const timeZoneOptions = useMemo(() => TIMEZONES.map((zone) => ({ value: zone, label: zone })), []);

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

  const onUploadAgreement = async (file) => {
    if (!file) return;
    await run(async () => {
      const uploaded = await liveAdminService.uploadAgreement(file);
      setField("agreement_file", uploaded.file_uri);
      setMessage({ kind: "ok", text: "Agreement uploaded (stored privately)." });
    });
  };

  const onAddSlot = () =>
    run(async () => {
      await epgUpsert.mutateAsync({ channel_id: channelId, ...slot, timezone: timeZone });
      setSlot({ title: "", start_local: "", end_local: "", description: "", genre: "" });
      setMessage({ kind: "ok", text: "Guide entry added." });
    });

  const onPreviewImport = () =>
    run(async () => {
      const result = await epgImport.mutateAsync({
        channel_id: channelId,
        format: importState.format,
        content: importState.content,
        timezone: timeZone,
        commit: false,
      });
      setImportState((previous) => ({ ...previous, preview: result, errors: result.errors ?? [] }));
    });

  const onCommitImport = () =>
    run(async () => {
      const result = await epgImport.mutateAsync({
        channel_id: channelId,
        format: importState.format,
        content: importState.content,
        timezone: timeZone,
        commit: true,
      });
      setImportState({ open: false, format: "csv", content: "", preview: null, errors: [] });
      setMessage({ kind: "ok", text: `${result.imported} guide entries imported.` });
    });

  const statusBadge = channel ? (
    <Badge variant={channel.status === "active" ? "success" : channel.status === "suspended" ? "danger" : "neutral"}>
      {STATUS_LABELS[channel.status] ?? channel.status}
    </Badge>
  ) : null;

  return (
    <div className="page-top page-x pb-20">
      <Link to="/admin/content/live-channels" className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Live channels
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-d3 text-ink">{isNew ? "New channel" : draft.name || "Channel"}</h1>
            {statusBadge}
            {draft.is_test ? (
              <Badge variant="warning" className="uppercase tracking-[0.06em]">
                TEST – not licensed
              </Badge>
            ) : null}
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
                  {item.optional ? " (not required for a test channel)" : ""}
                </span>
              </li>
            ))}
          </ul>
          {!checklist.ready ? (
            <p className="mt-2 text-[12px] text-ink-subtle">
              Activating is blocked until each item passes. Super Admins only.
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
            <Field label="Slug" hint="Used by /live/{slug}. Left empty it follows the name.">
              <Input value={draft.slug} onChange={(event) => setField("slug", event.target.value)} />
            </Field>
            <Field
              label="Logo URL"
              hint="Square PNG or SVG with transparent background, at least 512×512 px. Use the channel's light/white logo version for dark backgrounds."
            >
              <Input value={draft.logo} onChange={(event) => setField("logo", event.target.value)} />
            </Field>
            <LogoPreviewTile name={draft.name} logo={draft.logo} />
            {draft.is_test ? (
              <p className="flex items-start gap-2 rounded-field border border-warning/40 bg-warning/10 px-3 py-2 text-[13px] text-warning">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                Placeholder – replace with the channel's official logo
              </p>
            ) : null}
            <Field
              label="Logo for light backgrounds (optional)"
              hint="Only used if the app ever runs a light theme."
            >
              <Input
                value={draft.logo_on_light ?? ""}
                onChange={(event) => setField("logo_on_light", event.target.value)}
              />
            </Field>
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
            <Field label="Language">
              <Select ariaLabel="Language" value={draft.language_id} onValueChange={(value) => setField("language_id", value)} options={languageOptions} />
            </Field>
            <Field label="Order in the guide">
              <Input
                type="number"
                value={draft.sort_order}
                onChange={(event) => setField("sort_order", Number(event.target.value))}
              />
            </Field>
            <Checkbox
              label="Kids channel"
              checked={Boolean(draft.is_kids)}
              onCheckedChange={(checked) => setField("is_kids", Boolean(checked))}
            />
            {!isNew ? (
              <Switch
                label="Test channel (never active in production)"
                checked={Boolean(draft.is_test)}
                onCheckedChange={(checked) => setField("is_test", Boolean(checked))}
              />
            ) : null}
          </Section>
        ) : null}

        {tab === "stream" ? (
          <Section title="Stream" hint="Only staff who may manage this channel can see these values.">
            {!canManage ? (
              <p className="text-sm text-ink-muted">You do not have permission to see the stream settings.</p>
            ) : (
              <>
                <Field label="Delivery">
                  <Select
                    ariaLabel="Delivery type"
                    value={draft.stream_type}
                    onValueChange={(value) => setField("stream_type", value)}
                    options={[
                      { value: "fixed", label: "Fixed link" },
                      { value: "tokenised", label: "Tokenised link" },
                    ]}
                  />
                </Field>

                {draft.stream_type === "fixed" ? (
                  <p className="flex items-start gap-2 rounded-field border border-warning/40 bg-warning/10 px-3 py-2 text-[13px] text-warning">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    Fixed links can be copied and shared. Ask the channel for tokenised links before launch.
                  </p>
                ) : null}

                {channel?.has_stream_url && !editingStream ? (
                  <div className="grid gap-2">
                    <span className="text-[12px] font-medium uppercase tracking-[0.05em] text-ink-subtle">Stream URL</span>
                    <div className="flex items-center gap-2">
                      <code className="keep-ltr flex-1 truncate rounded-field border border-line bg-bg px-3 py-2 text-[13px] text-ink-subtle">
                        ••••••••••••••••••••
                      </code>
                      <Button variant="secondary" size="sm" onClick={() => setEditingStream(true)}>
                        Replace
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Field label="Stream URL" hint="https HLS master manifest (.m3u8).">
                    <Input
                      value={draft.stream_url}
                      placeholder="https://…/master.m3u8"
                      onChange={(event) => setField("stream_url", event.target.value)}
                    />
                  </Field>
                )}

                <Field label="Backup stream URL" hint="Tried once if the primary fails.">
                  <Input
                    value={draft.backup_stream_url}
                    onChange={(event) => setField("backup_stream_url", event.target.value)}
                  />
                </Field>

                {draft.stream_type === "tokenised" ? (
                  <>
                    <Field label="Secret name" hint="The NAME of the Base44 Secret that holds the key. The value is never stored here.">
                      <Input
                        value={draft.token_config?.secret_name ?? ""}
                        onChange={(event) => setToken("secret_name", event.target.value)}
                      />
                    </Field>
                    <Field label="Query parameter">
                      <Input
                        value={draft.token_config?.param_name ?? ""}
                        onChange={(event) => setToken("param_name", event.target.value)}
                      />
                    </Field>
                    <Field label="Link lifetime (seconds)">
                      <Input
                        type="number"
                        value={draft.token_config?.expiry_seconds ?? 300}
                        onChange={(event) => setToken("expiry_seconds", Number(event.target.value))}
                      />
                    </Field>
                  </>
                ) : null}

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
              </>
            )}
          </Section>
        ) : null}

        {tab === "rights" ? (
          <Section title="Rights & contract" hint="A channel cannot be activated without a licence on file.">
            <Field label="Licensor">
              <Select ariaLabel="Licensor" value={draft.licensor_id} onValueChange={(value) => setField("licensor_id", value)} options={licensorOptions} />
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
            <div className="grid gap-2">
              <span className="text-[12px] font-medium uppercase tracking-[0.05em] text-ink-subtle">Signed agreement (PDF)</span>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-field border border-line bg-surface-elevated px-3 py-2 text-sm text-ink hover:border-white/25">
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  Upload
                  <input
                    type="file"
                    accept="application/pdf"
                    className="hidden"
                    onChange={(event) => onUploadAgreement(event.target.files?.[0])}
                  />
                </label>
                {draft.agreement_file ? (
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 text-sm text-brand"
                    onClick={() =>
                      run(async () => {
                        const signed = await liveAdminService.agreementUrl(draft.agreement_file);
                        if (signed?.signed_url) window.open(signed.signed_url, "_blank", "noopener");
                      })
                    }
                  >
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    Open agreement
                  </button>
                ) : (
                  <span className="text-[12px] text-ink-subtle">Nothing uploaded yet.</span>
                )}
              </div>
              <span className="text-[12px] text-ink-subtle">Stored privately; the link is signed for five minutes.</span>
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

        {tab === "availability" ? (
          <Section title="Availability" hint="Who may watch it, and on which plan.">
            <Field label="Minimum plan">
              <Select
                ariaLabel="Minimum plan"
                value={String(draft.min_plan_tier ?? 1)}
                onValueChange={(value) => setField("min_plan_tier", Number(value))}
                options={planOptions}
              />
            </Field>
            <Field label="Maturity rating">
              <Select ariaLabel="Maturity rating" value={draft.maturity_rating_id} onValueChange={(value) => setField("maturity_rating_id", value)} options={ratingOptions} />
            </Field>
            <CountryPicker
              title="Allowed countries"
              hint="Empty means every country."
              value={draft.allowed_countries}
              onChange={(value) => setField("allowed_countries", value)}
              countries={options.data?.countries ?? []}
            />
            <CountryPicker
              title="Blocked countries"
              hint="Always refused, even if allowed above."
              value={draft.blocked_countries}
              onChange={(value) => setField("blocked_countries", value)}
              countries={options.data?.countries ?? []}
            />
          </Section>
        ) : null}

        {tab === "guide" ? (
          <Section title="Guide" hint="Times are entered in the timezone below and stored in UTC.">
            <Field label="Timezone">
              <Select ariaLabel="Timezone" value={timeZone} onValueChange={setTimeZone} options={timeZoneOptions} />
            </Field>

            <div className="grid gap-3 rounded-field border border-line bg-bg p-3">
              <Field label="Add a programme">
                <Input
                  placeholder="Programme title"
                  value={slot.title}
                  onChange={(event) => setSlot({ ...slot, title: event.target.value })}
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Starts">
                  <Input type="datetime-local" value={slot.start_local} onChange={(event) => setSlot({ ...slot, start_local: event.target.value })} />
                </Field>
                <Field label="Ends">
                  <Input type="datetime-local" value={slot.end_local} onChange={(event) => setSlot({ ...slot, end_local: event.target.value })} />
                </Field>
              </div>
              <Button size="sm" onClick={onAddSlot} disabled={!slot.title || isNew} loading={epgUpsert.isPending}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add to guide
              </Button>
            </div>

            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium uppercase tracking-[0.05em] text-ink-subtle">
                  Next 48 hours
                </span>
                <Button variant="ghost" size="sm" onClick={() => setImportState({ ...importState, open: !importState.open })}>
                  Import CSV / XMLTV
                </Button>
              </div>

              {importState.open ? (
                <div className="grid gap-2 rounded-field border border-line bg-bg p-3">
                  <Select
                    ariaLabel="Import format"
                    value={importState.format}
                    onValueChange={(value) => setImportState({ ...importState, format: value, preview: null, errors: [] })}
                    options={[
                      { value: "csv", label: "CSV (title,start,end,description,genre)" },
                      { value: "xmltv", label: "XMLTV" },
                    ]}
                  />
                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-brand">
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    Choose a file
                    <input
                      type="file"
                      accept=".csv,.xml,text/csv,text/xml,application/xml"
                      className="hidden"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () =>
                          setImportState((previous) => ({
                            ...previous,
                            content: String(reader.result ?? ""),
                            preview: null,
                            errors: [],
                          }));
                        reader.readAsText(file);
                      }}
                    />
                  </label>
                  <Textarea
                    rows={3}
                    placeholder="…or paste the file contents"
                    value={importState.content}
                    onChange={(event) => setImportState({ ...importState, content: event.target.value, preview: null })}
                  />
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={onPreviewImport} loading={epgImport.isPending} disabled={!importState.content}>
                      Preview
                    </Button>
                    <Button
                      size="sm"
                      onClick={onCommitImport}
                      loading={epgImport.isPending}
                      disabled={!importState.preview || importState.errors.length > 0}
                    >
                      Import {importState.preview ? `${importState.preview.valid} rows` : ""}
                    </Button>
                  </div>
                  {importState.preview ? (
                    <p className="text-[12px] text-ink-muted">
                      {importState.preview.total} rows read · {importState.preview.valid} valid ·{" "}
                      {importState.errors.length} with problems
                    </p>
                  ) : null}
                  {importState.errors.length ? (
                    <ul className="max-h-40 overflow-y-auto text-[12px] text-danger">
                      {importState.errors.map((error, index) => (
                        <li key={index}>
                          Line {error.line}: {error.message}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}

              {(data?.programmes ?? []).length ? (
                <ul className="divide-y divide-line/60">
                  {(data?.programmes ?? []).map((row) => (
                    <li key={row.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <span className="min-w-0">
                        <span className="block truncate text-ink">{row.title}</span>
                        <span className="block text-[12px] text-ink-subtle">
                          {formatSlot(row.start_at, timeZone)} – {formatSlot(row.end_at, timeZone)}
                        </span>
                      </span>
                      <button
                        type="button"
                        aria-label={`Delete ${row.title}`}
                        className="text-ink-subtle hover:text-danger"
                        onClick={() => run(async () => { await epgDelete.mutateAsync(row.id); })}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-ink-subtle">No programmes yet.</p>
              )}
            </div>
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
  licensor: "Licensor chosen",
  contract_ref: "Contract reference",
  contract_dates: "Contract in date",
  agreement: "Agreement uploaded",
  signed: "Signed confirmation",
  manifest: "Manifest checked in the last 24 hours",
  test: "Not a test channel in production",
};

export default LiveChannelEditorPage;