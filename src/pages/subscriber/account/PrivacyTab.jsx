import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/DsBadge";
import { Button } from "@/components/ui/DsButton";
import { Select, Switch, Textarea } from "@/components/ui/DsFields";
import { QueryState } from "@/components/ui/QueryState";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { useMyConsents } from "@/hooks/useMyConsents";
import { useMyDataRequests, MY_REQUESTS_KEY } from "@/hooks/useDataRequests";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { consentService } from "@/services/consentService";
import { dataRequestService } from "@/services/dataRequestService";
import { DATA_REQUEST_TYPE } from "@/domain/enums";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

const LABEL = "text-[12px] font-medium uppercase tracking-[0.06em] text-ink-muted";
const MARKETING = ["marketing_email", "marketing_sms"];

/** /account/privacy — marketing consent and the subscriber's data rights. */
export function PrivacyTab() {
  const consents = useMyConsents();
  const requests = useMyDataRequests();
  const [requestType, setRequestType] = useState(DATA_REQUEST_TYPE[0]);
  const [details, setDetails] = useState("");

  const update = useServiceMutation(consentService.update, {
    successMessageKey: "account.privacy.saved",
    invalidateKeys: [["consents", "mine"]],
  });
  const create = useServiceMutation(dataRequestService.create, {
    successMessageKey: "account.privacy.sent",
    invalidateKeys: [MY_REQUESTS_KEY],
  });

  const latest = (type) => (consents.data?.items ?? []).find((row) => row.consent_type === type);
  const granted = (type) => latest(type)?.is_granted === true;

  async function submit(event) {
    event.preventDefault();
    await create.mutateAsync({ request_type: requestType, details: details.trim() });
    setDetails("");
  }

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <section>
        <h2 className="font-display text-[17px] font-semibold text-ink">
          {t("account.privacy.marketing_title")}
        </h2>
        <p className="mt-1 text-sm text-ink-muted">{t("account.privacy.marketing_subtitle")}</p>

        {consents.isPending ? (
          <Skeleton className="mt-4 h-24 w-full" />
        ) : (
          <div className="mt-4 space-y-4 rounded-field border border-line p-4">
            {MARKETING.map((type) => (
              <Switch
                key={type}
                checked={granted(type)}
                disabled={update.isPending}
                onCheckedChange={(checked) =>
                  update.mutate({ consent_type: type, is_granted: checked })
                }
                label={t(`account.privacy.${type}`)}
              />
            ))}
          </div>
        )}

        <h2 className="mt-8 font-display text-[17px] font-semibold text-ink">
          {t("account.privacy.request_title")}
        </h2>
        <form onSubmit={submit} className="mt-3 space-y-3 rounded-field border border-line p-4">
          <div className="space-y-1.5">
            <span className={LABEL}>{t("account.privacy.request_type")}</span>
            <Select
              value={requestType}
              onValueChange={setRequestType}
              options={DATA_REQUEST_TYPE.map((value) => ({
                value,
                label: t(`account.privacy.types.${value}`),
              }))}
            />
          </div>
          <div className="space-y-1.5">
            <span className={LABEL}>{t("account.privacy.details")}</span>
            <Textarea
              value={details}
              maxLength={1000}
              placeholder={t("account.privacy.details_placeholder")}
              onChange={(event) => setDetails(event.target.value)}
            />
          </div>
          <Button type="submit" size="sm" loading={create.isPending}>
            {t("account.privacy.submit")}
          </Button>
        </form>
      </section>

      <section>
        <h2 className="font-display text-[17px] font-semibold text-ink">
          {t("account.privacy.requests_title")}
        </h2>
        <div className="mt-3">
          <QueryState
            query={requests}
            isEmpty={(rows) => rows.length === 0}
            empty={{
              icon: ShieldCheck,
              title: t("account.privacy.none"),
              message: t("account.privacy.none_help"),
            }}
          >
            {(data) => (
              <ul className="divide-y divide-line rounded-card border border-line">
                {data.items.map((row) => (
                  <li key={row.id} className="space-y-1 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-medium text-ink">
                        {t(`account.privacy.types.${row.request_type}`)}
                      </span>
                      <Badge>{t(`account.privacy.status.${row.status}`)}</Badge>
                    </div>
                    {row.details ? (
                      <p className="text-[13px] text-ink-muted">{row.details}</p>
                    ) : null}
                    <p className="text-[12px] text-ink-subtle">
                      {formatLocal(row.created_date)}
                      {row.due_at ? ` · ${t("account.privacy.due")} ${formatLocal(row.due_at)}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </QueryState>
        </div>
      </section>
    </div>
  );
}

export default PrivacyTab;