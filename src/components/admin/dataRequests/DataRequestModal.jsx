import { useEffect, useState } from "react";
import { Button } from "@/components/ui/DsButton";
import { Modal } from "@/components/ui/DsModal";
import { Select, Textarea } from "@/components/ui/DsFields";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { dataRequestService } from "@/services/dataRequestService";
import { ADMIN_REQUESTS_KEY } from "@/hooks/useDataRequests";
import { DATA_REQUEST_STATUS } from "@/domain/enums";
import { t } from "@/i18n";

const LABEL = "text-[12px] font-medium uppercase tracking-[0.06em] text-ink-muted";

/** Move one privacy request through its lifecycle. */
export function DataRequestModal({ request, open, onOpenChange }) {
  const [status, setStatus] = useState("open");
  const [note, setNote] = useState("");

  const save = useServiceMutation(dataRequestService.update, {
    successMessageKey: "admin.data_requests_page.saved",
    invalidateKeys: [ADMIN_REQUESTS_KEY],
  });

  useEffect(() => {
    if (!open) return;
    setStatus(request?.status ?? "open");
    setNote("");
  }, [open, request]);

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t("admin.data_requests_page.update_title")}
      description={request?.user_email}
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button
            size="sm"
            loading={save.isPending}
            onClick={async () => {
              await save.mutateAsync({ id: request.id, status, note });
              onOpenChange(false);
            }}
          >
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="space-y-4 py-2">
        <div className="space-y-1.5">
          <span className={LABEL}>{t("admin.data_requests_page.status")}</span>
          <Select
            value={status}
            onValueChange={setStatus}
            options={DATA_REQUEST_STATUS.map((value) => ({
              value,
              label: t(`account.privacy.status.${value}`),
            }))}
          />
        </div>
        <div className="space-y-1.5">
          <span className={LABEL}>{t("admin.data_requests_page.note")}</span>
          <Textarea
            value={note}
            maxLength={1000}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>
        {request?.details ? (
          <div className="space-y-1.5">
            <span className={LABEL}>{t("account.privacy.details")}</span>
            <p className="rounded-field border border-line p-3 text-[13px] text-ink-muted">
              {request.details}
            </p>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}

export default DataRequestModal;