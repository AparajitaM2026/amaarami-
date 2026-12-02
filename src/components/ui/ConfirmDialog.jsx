import { useState } from "react";
import { Button } from "@/components/ui/DsButton";
import { Modal } from "@/components/ui/DsModal";
import { t } from "@/i18n";

/** Confirmation dialog for destructive actions. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  danger = true,
  onConfirm,
}) {
  const [busy, setBusy] = useState(false);

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await onConfirm?.();
      onOpenChange?.(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      size="sm"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={() => onOpenChange?.(false)}>
            {cancelLabel || t("common.cancel")}
          </Button>
          <Button
            variant={danger ? "danger" : "primary"}
            size="sm"
            loading={busy}
            onClick={handleConfirm}
          >
            {confirmLabel || t("common.confirm")}
          </Button>
        </>
      }
    />
  );
}

export default ConfirmDialog;