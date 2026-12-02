import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/DsButton";
import { Modal } from "@/components/ui/DsModal";
import { Checkbox, Input, Switch, Textarea } from "@/components/ui/DsFields";
import { COUNTRIES } from "@/domain/countries";
import { toLocalInputValue } from "@/domain/dates";
import { useAdminMarkets } from "@/hooks/useAdminMarkets";
import { useAdminPlans } from "@/hooks/useMonetisationAdmin";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

const STATUSES = ["active", "trialing", "past_due", "grace", "cancelled", "expired"];
const STEPS = ["content", "audience", "schedule", "review"];
const EMPTY = {
  id: "",
  name: "",
  subject: "",
  body: "",
  channel_inapp: true,
  channel_email: false,
  is_promotional: false,
  audience: { markets: [], countries: [], plan_ids: [], subscription_statuses: [] },
};

/** Toggle one value inside a draft.audience list. */
function toggle(list, value) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

/** The four-step announcement composer with a live audience count. */
export function BroadcastWizard({ open, onOpenChange, value, busy, onPreview, onSave, onTest }) {
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState(value ?? EMPTY);
  const [schedule, setSchedule] = useState(value?.scheduled_at ? toLocalInputValue(value.scheduled_at) : "");
  const [counts, setCounts] = useState({ recipients: 0, excluded_no_consent: 0 });
  const [countryQuery, setCountryQuery] = useState("");
  const [error, setError] = useState("");
  const previewRef = useRef(onPreview);
  previewRef.current = onPreview;

  const plans = useAdminPlans();
  const markets = useAdminMarkets();
  const planRows = plans.data?.plans ?? [];
  const marketRows = markets.data?.items ?? [];

  const set = (patch) => setDraft((current) => ({ ...current, ...patch }));
  const setAudience = (patch) =>
    setDraft((current) => ({ ...current, audience: { ...current.audience, ...patch } }));

  const audienceKey = JSON.stringify(draft.audience) + String(draft.is_promotional);

  // A live count: every audience change re-asks the backend 400 ms later.
  useEffect(() => {
    if (!open || step !== 1) return undefined;
    const timer = setTimeout(async () => {
      try {
        const result = await previewRef.current({ ...draft, scheduled_at: schedule });
        setCounts({
          recipients: result?.recipients ?? 0,
          excluded_no_consent: result?.excluded_no_consent ?? 0,
        });
      } catch (previewError) {
        setError(previewError?.message ?? "");
      }
    }, 400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audienceKey, open, step]);

  const countryOptions = useMemo(() => {
    const needle = countryQuery.trim().toLowerCase();
    return COUNTRIES.filter((row) => !needle || row.name.toLowerCase().includes(needle)).slice(0, 40);
  }, [countryQuery]);

  const scheduledIso = schedule ? new Date(schedule).toISOString() : "";

  const payload = { ...draft, scheduled_at: scheduledIso };
  const canLeaveContent = draft.name.trim() && draft.subject.trim() && draft.body.trim();

  const footer = (
    <div className="flex w-full flex-wrap items-center gap-2">
      <Button variant="secondary" disabled={step === 0} onClick={() => setStep((current) => current - 1)}>
        {t("adminNotif.wizard.back")}
      </Button>
      {step < 3 ? (
        <Button
          className="ms-auto"
          disabled={step === 0 && !canLeaveContent}
          onClick={() => setStep((current) => current + 1)}
        >
          {t("adminNotif.wizard.next")}
        </Button>
      ) : (
        <Button
          className="ms-auto"
          loading={busy}
          onClick={async () => {
            setError("");
            try {
              await onSave(payload);
              onOpenChange(false);
            } catch (saveError) {
              setError(saveError?.message ?? "");
            }
          }}
        >
          {scheduledIso ? t("adminNotif.wizard.schedule") : t("adminNotif.wizard.save_draft")}
        </Button>
      )}
    </div>
  );

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t("adminNotif.wizard.title")}
      description={t(`adminNotif.wizard.step_${STEPS[step]}`)}
      size="lg"
      footer={footer}
    >
      <div className="mb-4 flex gap-1" aria-hidden="true">
        {STEPS.map((name, index) => (
          <span
            key={name}
            className={cn("h-1 flex-1 rounded-full", index <= step ? "bg-brand" : "bg-white/10")}
          />
        ))}
      </div>

      {step === 0 ? (
        <div className="space-y-3">
          <Input value={draft.name} placeholder={t("adminNotif.broadcast.name")} onChange={(event) => set({ name: event.target.value })} />
          <Input value={draft.subject} placeholder={t("adminNotif.broadcast.subject")} onChange={(event) => set({ subject: event.target.value })} />
          <Textarea rows={5} value={draft.body} placeholder={t("adminNotif.broadcast.body")} onChange={(event) => set({ body: event.target.value })} />
          <div className="flex flex-wrap gap-4">
            <Switch label={t("adminNotif.template.inapp")} checked={draft.channel_inapp} onCheckedChange={(checked) => set({ channel_inapp: Boolean(checked) })} />
            <Switch label={t("adminNotif.template.email")} checked={draft.channel_email} onCheckedChange={(checked) => set({ channel_email: Boolean(checked) })} />
            <Switch label={t("adminNotif.broadcast.promotional")} checked={draft.is_promotional} onCheckedChange={(checked) => set({ is_promotional: Boolean(checked) })} />
          </div>
        </div>
      ) : null}

      {step === 1 ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="mb-1 text-[12px] uppercase tracking-[0.06em] text-ink-subtle">{t("adminNotif.audience.markets")}</p>
              <div className="max-h-36 overflow-y-auto rounded-field border border-line p-2">
                {marketRows.map((row) => (
                  <Checkbox
                    key={row.code}
                    className="py-0.5"
                    label={`${row.name} (${row.code})`}
                    checked={draft.audience.markets.includes(row.code)}
                    onCheckedChange={() => setAudience({ markets: toggle(draft.audience.markets, row.code) })}
                  />
                ))}
              </div>
            </div>
            <div>
              <p className="mb-1 text-[12px] uppercase tracking-[0.06em] text-ink-subtle">{t("adminNotif.audience.plans")}</p>
              <div className="max-h-36 overflow-y-auto rounded-field border border-line p-2">
                {planRows.map((row) => (
                  <Checkbox
                    key={row.id}
                    className="py-0.5"
                    label={row.name}
                    checked={draft.audience.plan_ids.includes(row.id)}
                    onCheckedChange={() => setAudience({ plan_ids: toggle(draft.audience.plan_ids, row.id) })}
                  />
                ))}
              </div>
            </div>
            <div>
              <p className="mb-1 text-[12px] uppercase tracking-[0.06em] text-ink-subtle">{t("adminNotif.audience.statuses")}</p>
              <div className="rounded-field border border-line p-2">
                {STATUSES.map((status) => (
                  <Checkbox
                    key={status}
                    className="py-0.5"
                    label={t(`billing.status.${status}`)}
                    checked={draft.audience.subscription_statuses.includes(status)}
                    onCheckedChange={() =>
                      setAudience({ subscription_statuses: toggle(draft.audience.subscription_statuses, status) })
                    }
                  />
                ))}
              </div>
            </div>
            <div>
              <p className="mb-1 text-[12px] uppercase tracking-[0.06em] text-ink-subtle">{t("adminNotif.audience.countries")}</p>
              <Input value={countryQuery} placeholder={t("common.search")} onChange={(event) => setCountryQuery(event.target.value)} />
              <div className="mt-1 max-h-28 overflow-y-auto rounded-field border border-line p-2">
                {countryOptions.map((row) => (
                  <Checkbox
                    key={row.code}
                    className="py-0.5"
                    label={`${row.name} (${row.code})`}
                    checked={draft.audience.countries.includes(row.code)}
                    onCheckedChange={() => setAudience({ countries: toggle(draft.audience.countries, row.code) })}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-field border border-line bg-surface p-3">
            <p className="text-[13px] text-ink">
              {t("adminNotif.audience.count", { count: counts.recipients })}
            </p>
            <p className="mt-1 text-[12px] text-ink-muted">
              {t("adminNotif.audience.excluded", { count: counts.excluded_no_consent })}
            </p>
          </div>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="space-y-2">
          <p className="text-[13px] text-ink-muted">{t("adminNotif.wizard.schedule_hint")}</p>
          <Input type="datetime-local" value={schedule} onChange={(event) => setSchedule(event.target.value)} />
          <p className="text-[12px] text-ink-subtle">
            {scheduledIso ? t("adminNotif.wizard.stored_utc", { at: scheduledIso }) : t("adminNotif.wizard.no_schedule")}
          </p>
        </div>
      ) : null}

      {step === 3 ? (
        <div className="space-y-2 text-[13px] text-ink-muted">
          <p className="text-[15px] font-semibold text-ink">{draft.name}</p>
          <p>{draft.subject}</p>
          <p className="whitespace-pre-wrap">{draft.body}</p>
          <p>
            {t("adminNotif.audience.count", { count: counts.recipients })} ·{" "}
            {t("adminNotif.audience.excluded", { count: counts.excluded_no_consent })}
          </p>
          <p>
            {scheduledIso
              ? t("adminNotif.wizard.stored_utc", { at: scheduledIso })
              : t("adminNotif.wizard.send_manually")}
          </p>
          <Button
            size="sm"
            variant="secondary"
            disabled={!draft.id}
            onClick={async () => {
              try {
                await onTest(payload);
              } catch (testError) {
                setError(testError?.message ?? "");
              }
            }}
          >
            {t("adminNotif.template.send_test")}
          </Button>
          {draft.id ? null : (
            <p className="text-[12px] text-ink-subtle">{t("adminNotif.wizard.save_before_test")}</p>
          )}
        </div>
      ) : null}

      {error ? <p className="mt-3 text-[13px] text-danger">{error}</p> : null}
    </Modal>
  );
}

export default BroadcastWizard;