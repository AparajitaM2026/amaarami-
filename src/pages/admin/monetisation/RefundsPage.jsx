import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Undo2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/DsButton";
import { Modal } from "@/components/ui/DsModal";
import { Input, Select } from "@/components/ui/DsFields";
import { Badge } from "@/components/ui/DsBadge";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { useToast } from "@/components/ui/use-toast";
import { useAccess } from "@/hooks/useAccess";
import { useAdminRefunds, ADMIN_REFUNDS_KEY, ADMIN_TX_KEY } from "@/hooks/useMonetisationAdmin";
import { monetisationService } from "@/services/monetisationService";
import { REFUND_STATUS } from "@/domain/enums";
import { formatLocal } from "@/domain/dates";
import { formatMoney } from "@/domain/money";
import { t } from "@/i18n";

const STATUS_VARIANTS = {
  requested: "warning",
  approved: "info",
  processed: "success",
  rejected: "danger",
};

/** /admin/monetisation/refunds — the refund queue with approve and reject. */
export function RefundsPage() {
  const access = useAccess();
  const canApprove = access.can("refunds", "approve");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [status, setStatus] = useState("");
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState("");

  const query = useAdminRefunds({ status });
  const rows = query.data?.items ?? [];

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ADMIN_REFUNDS_KEY });
    await queryClient.invalidateQueries({ queryKey: ADMIN_TX_KEY });
  };

  const approve = useMutation({
    mutationFn: (refundId) => monetisationService.approveRefund(refundId),
    onSuccess: async () => {
      await refresh();
      toast({ title: t("monetisation.approve") });
    },
  });

  const reject = useMutation({
    mutationFn: () => monetisationService.rejectRefund(rejecting.id, reason),
    onSuccess: async () => {
      await refresh();
      setRejecting(null);
      setReason("");
      toast({ title: t("monetisation.reject") });
    },
  });

  return (
    <div>
      <PageHeader title={t("monetisation.refunds_title")} subtitle={t("monetisation.refunds_subtitle")} />

      <div className="mt-6 w-52">
        <Select
          value={status}
          onValueChange={setStatus}
          options={[
            { value: "", label: t("common.all") },
            ...REFUND_STATUS.map((value) => ({ value, label: t(`monetisation.refund_status.${value}`) })),
          ]}
        />
      </div>

      <div className="mt-4">
        {query.isPending ? (
          <Skeleton className="h-56 w-full rounded-card" />
        ) : query.isError ? (
          <ErrorState message={query.error?.message} onRetry={query.refetch} />
        ) : rows.length === 0 ? (
          <EmptyState icon={Undo2} title={t("monetisation.no_refunds")} />
        ) : (
          <div className="overflow-x-auto rounded-card border border-line">
            <table className="w-full min-w-[980px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-line bg-surface-elevated text-[12px] uppercase tracking-[0.06em] text-ink-subtle">
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.from")}</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.email")}</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.amount")}</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.reason")}</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.requester")}</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.status")}</th>
                  <th scope="col" className="px-4 py-2.5 text-end font-medium" />
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-b border-line/60 last:border-0">
                    <td className="px-4 py-3 text-ink-muted">
                      {formatLocal(row.created_date, { dateStyle: "medium", timeStyle: null })}
                    </td>
                    <td className="px-4 py-3 text-ink">{row.account_email || "—"}</td>
                    <td className="px-4 py-3 text-ink">
                      {formatMoney(row.amount_minor, row.currency)}
                      {row.is_simulated ? (
                        <Badge variant="warning" className="ms-2">SIM</Badge>
                      ) : null}
                    </td>
                    <td className="max-w-[260px] px-4 py-3 text-ink-muted">{row.reason || "—"}</td>
                    <td className="px-4 py-3 text-ink-muted">{row.requested_by_email || "—"}</td>
                    <td className="px-4 py-3">
                      <Badge variant={STATUS_VARIANTS[row.status] ?? "neutral"}>
                        {t(`monetisation.refund_status.${row.status}`)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-end">
                      {canApprove && row.status === "requested" ? (
                        <div className="flex justify-end gap-1">
                          <Button
                            size="sm"
                            variant="secondary"
                            loading={approve.isPending && approve.variables === row.id}
                            onClick={() => approve.mutate(row.id)}
                          >
                            {t("monetisation.approve")}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setRejecting(row);
                              setReason("");
                            }}
                          >
                            {t("monetisation.reject")}
                          </Button>
                        </div>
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
        open={Boolean(rejecting)}
        onOpenChange={(open) => !open && setRejecting(null)}
        title={t("monetisation.reject_title")}
        description={
          rejecting
            ? t("monetisation.refund_of", {
                amount: formatMoney(rejecting.amount_minor, rejecting.currency),
              })
            : undefined
        }
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setRejecting(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={reject.isPending}
              disabled={!reason.trim()}
              onClick={() => reject.mutate()}
            >
              {t("monetisation.reject")}
            </Button>
          </>
        }
      >
        <label className="mt-4 block text-sm text-ink-muted">
          {t("monetisation.reason")}
          <Input value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1" />
        </label>
      </Modal>
    </div>
  );
}

export default RefundsPage;