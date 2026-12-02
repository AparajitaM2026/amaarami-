import { useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/DsButton";
import { Badge } from "@/components/ui/DsBadge";
import { Input, Select } from "@/components/ui/DsFields";
import { CountryPicker } from "@/components/catalogue/CountryPicker";
import { rightsService } from "@/services/rightsService";
import { useToast } from "@/components/ui/use-toast";
import { t } from "@/i18n";

const PLAN_OPTIONS = [1, 2, 3].map((tier) => ({ value: String(tier), label: String(tier) }));

/** Runs the same availability rule the subscriber pages use. */
export function AvailabilityTester({ titleId }) {
  const [country, setCountry] = useState("IN");
  const [planTier, setPlanTier] = useState("1");
  const [at, setAt] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  const run = async () => {
    setBusy(true);
    try {
      const data = await rightsService.checkAvailability({
        title_id: titleId,
        country,
        plan_tier: Number(planTier),
        ...(at ? { at: new Date(at).toISOString() } : {}),
      });
      setResult(data);
    } catch (error) {
      toast({
        variant: "destructive",
        title: t(`errors.${error?.code || "unknown"}`),
        description: error?.message || t("errors.generic"),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="rounded-card border-line bg-surface p-4">
      <h3 className="font-display text-sm font-semibold text-ink">{t("catalogue.rights.tester")}</h3>
      <p className="mb-3 text-[12px] text-ink-subtle">{t("catalogue.rights.tester_help")}</p>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.rights.tester_country")}</span>
          <CountryPicker value={country} onChange={setCountry} multiple={false} />
        </div>
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.rights.tester_plan")}</span>
          <Select value={planTier} onValueChange={setPlanTier} options={PLAN_OPTIONS} />
        </label>
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.rights.tester_at")}</span>
          <Input type="datetime-local" value={at} onChange={(event) => setAt(event.target.value)} />
        </label>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <Button size="sm" loading={busy} disabled={!country} onClick={run}>
          {t("catalogue.rights.tester_run")}
        </Button>
        {result ? (
          <Badge variant={result.available ? "success" : "danger"}>
            {t(result.available ? "catalogue.rights.tester_available" : "catalogue.rights.tester_unavailable")}
          </Badge>
        ) : (
          <span className="text-[12px] text-ink-subtle">{t("catalogue.rights.tester_idle")}</span>
        )}
      </div>

      {result ? (
        <div className="mt-3 space-y-2 text-[12px] text-ink-muted">
          <p>
            {result.country || "-"} · {result.plan_tier} · {t("catalogue.rights.tester_windows", { count: result.windows_considered })}
          </p>
          {result.episodes_total ? (
            <p>
              {t("catalogue.rights.tester_episodes", {
                available: result.episodes_available,
                total: result.episodes_total,
              })}
            </p>
          ) : null}
          {result.reasons?.length ? (
            <ul className="space-y-1">
              {result.reasons.map((reason) => (
                <li key={reason} className="flex items-start gap-1.5 text-danger">
                  <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {t(`catalogue.rights.reason_${reason}`)}
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex items-center gap-1.5 text-success">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {t("catalogue.rights.tester_available")}
            </p>
          )}
        </div>
      ) : null}
    </Card>
  );
}

export default AvailabilityTester;