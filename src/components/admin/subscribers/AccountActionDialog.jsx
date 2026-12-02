import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/DsModal";
import { Button } from "@/components/ui/DsButton";
import { Textarea } from "@/components/ui/DsFields";
import { t } from "@/i18n";

/**
 * The reason dialog every audited account action uses: suspend, reactivate or
 * sign out all devices. `count` > 1 means a bulk action.
 */
export function AccountActionDialog({ open, onOpenChange, action, count = 1, busy = false, onConfirm }) {
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (open) setReason("");
  }, [open]);

  const title =
    action === "suspend"
      ? t("subscribers.action.suspend")
      : action === "reactivate"
        ? t("subscribers.action.reactivate")
        : t("subscribers.action.sign_out_all");

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={
        action === "suspend" && count > 1
          ? t("subscribers.action.bulk_suspend_body", { count })
          : t("subscribers.action.body", { count })
      }
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange?.(false)}>
            {t("common.cancel")}
          </Button>
          <Button
            variant={action === "suspend" ? "danger" : "primary"}
            loading={busy}
            disabled={reason.trim().length < 3}
            onClick={() => onConfirm?.(reason.trim())}
          >
            {t("common.confirm")}
          </Button>
        </>
      }
    >
      <label htmlFor="action-reason" className="text-sm font-medium text-ink">
        {t("subscribers.action.reason")}
      </label>
      <Textarea
        id="action-reason"
        rows={3}
        className="mt-1.5"
        value={reason}
        maxLength={400}
        onChange={(event) => setReason(event.target.value)}
      />
    </Modal>
  );
}

export default AccountActionDialog;