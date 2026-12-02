import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Receipt } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/DsButton";
import { Modal } from "@/components/ui/DsModal";
import { Input, Switch } from "@/components/ui/DsFields";
import { Badge } from "@/components/ui/DsBadge";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { useToast } from "@/components/ui/use-toast";
import { useAccess } from "@/hooks/useAccess";
import { useAdminTransactions, ADMIN_TX_KEY } from "@/hooks/useMonetisationAdmin";
import { monetisationService } from "@/services/monetisationService";
import { formatLocal } from "@/domain/dates";
import { formatMoney, fromMinor, toMinor } from "@/domain/money";
import { t } from "@/i18n";

/** /admin/monetisation/transactions — charges and refunds, with refund requests. */
export function TransactionsPage() {
  const access = useAccess();
  const canRefund = access.can("refunds", "create");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [includeSimulated, setIncludeSimulated] = useState(false);
  const [status, setStatus] = useState("");
  const query = useAdminTransactions({ include_simulated: includeSimulated, status });
  const [target, setTarget] = useState(null);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  const request = useMutation({
    mutationFn: () =>
      monetisationService.requestRefund({
        transaction_id: target.id,
        amount_minor: toMinor(amount),
        reason,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ADMIN_TX_KEY });
      await queryClient.invalidateQueries({ queryKey: ["admin", "billing", "refunds"] });
      toast({ title: t("monetisation.request_refund") });
      setTarget(null);
      setError("");
    },
    onError: (failure) => setError(failure?.message ?? t("errors.unknown")),
  });

  const rows = query.data?.items ?? [];

  return (
    <div>
      <PageHeader title={t("monetisation.txn_title")} subtitle={t("monetisation.txn_subtitle")} />

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2">
          <Switch checked={includeSimulated} onCheckedChange={setIncludeSimulated} />
          <span className="text-sm text-ink-muted">{t("monetisation.include_simulated")}</span>
        </div>
        <div className="flex items-center gap-2">
          {["", "succeeded", "failed", "pending"].map((value) => (
            <button
              key={value || "all"}
              type="button"
              onClick={() => setStatus(value)}
              className={`rounded-full border px-3 py-1 text-[12px] ${
                status === value ? "border-brand/50 bg-brand/10 text-brand" : "border-line text-ink-muted"
              }`}
            >
              {value || t("common.search")}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4">
        {query.isPending ? (
          <Skeleton className="h-56 w-full rounded-card" />
        ) : query.isError ? (
          <ErrorState message={query.error?.message} onRetry={query.refetch} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title={t("monetisation.empty")}
            message={t(includeSimulated ? "monetisation.empty_none" : "monetisation.empty_simulated_only")}
          />
        ) : (
          <div className="overflow-x-auto rounded-card border border-line">
            <table className="w-full min-w-[900px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-line bg-surface-elevated text-[12px] uppercase tracking-[0.06em] text-ink-subtle">
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.from")}</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.email")}</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.txn_title")}</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.amount")}</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.status")}</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.invoices")}</th>
                  <th scope="col" className="px-4 py-2.5 text-end font-medium" />
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-b border-line/60 last:border-0">
                    <td className="px-4 py-3 text-ink-muted">
                      {formatLocal(row.occurred_at, { dateStyle: "medium", timeStyle: null })}
                    </td>
                    <td className="px-4 py-3 text-ink">{row.account_email}</td>
                    <td className="px-4 py-3 text-ink-muted">
                      {row.txn_type} · {row.market_code}
                      {row.is_simulated ? <Badge variant="warning" className="ms-2">SIM</Badge> : null}
                    </td>
                    <td className="px-4 py-3 text-ink">{formatMoney(row.amount_minor, row.currency)}</td>
                    <td className="px-4 py-3">
                      <Badge variant={row.status === "succeeded" ? "success" : row.status === "failed" ? "danger" : "warning"}>
                        {row.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-ink-muted">{row.invoice_no || "—"}</td>
                    <td className="px-4 py-3 text-end">
                      {canRefund && row.txn_type === "charge" && row.status === "succeeded" ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setTarget(row);
                            setAmount(fromMinor(row.amount_minor));
                            setReason("");
                            setError("");
                          }}
                        >
                          {t("monetisation.request_refund")}
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={Boolean(target)}
        onOpenChange={(open) => !open && setTarget(null)}
        title={t("monetisation.request_title")}
        description={
          target
            ? t("monetisation.remaining", {
                amount: formatMoney(target.amount_minor, target.currency),
              })
            : undefined
        }
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setTarget(null)}>
              {t("common.cancel")}
            </Button>
            <Button size="sm" loading={request.isPending} disabled={!amount} onClick={() => request.mutate()}>
              {t("monetisation.request_refund")}
            </Button>
          </>
        }
      >
        <div className="mt-4 space-y-3">
          <label className="block text-sm text-ink-muted">
            {t("monetisation.amount")}
            <Input
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className="mt-1 w-40"
            />
          </label>
          <label className="block text-sm text-ink-muted">
            {t("monetisation.reason")}
            <Input value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1" />
          </label>
          {error ? (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}

export default TransactionsPage;