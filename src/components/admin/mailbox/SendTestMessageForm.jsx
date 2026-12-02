import { useEffect, useState } from "react";
import { Button } from "@/components/ui/DsButton";
import { Modal } from "@/components/ui/DsModal";
import { Input, Select, Textarea } from "@/components/ui/DsFields";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { messageService } from "@/services/messageService";
import { MESSAGE_CHANNEL } from "@/domain/enums";
import { t } from "@/i18n";

const EMPTY = {
  channel: "email",
  recipient: "",
  template_code: "test_message",
  subject: "",
  body: "",
};

const LABEL = "text-[12px] font-medium uppercase tracking-[0.06em] text-ink-muted";

/** Records a simulated message through the MessageProvider simulator. */
export function SendTestMessageForm({ open, onOpenChange }) {
  const [form, setForm] = useState(EMPTY);

  const send = useServiceMutation(messageService.send, {
    successMessageKey: "admin.mailbox_page.sent",
    invalidateKeys: [["admin", "dev-mailbox"]],
  });

  useEffect(() => {
    if (open) setForm(EMPTY);
  }, [open]);

  const update = (patch) => setForm((current) => ({ ...current, ...patch }));
  const ready = form.recipient.trim().length > 0 && form.body.trim().length > 0;

  const handleSend = async () => {
    await send.mutateAsync({
      channel: form.channel,
      recipient: form.recipient.trim(),
      template_code: form.template_code.trim(),
      subject: form.subject.trim(),
      body: form.body,
    });
    onOpenChange(false);
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t("admin.mailbox_page.compose_title")}
      description={t("admin.mailbox_page.compose_hint")}
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button size="sm" loading={send.isPending} disabled={!ready} onClick={handleSend}>
            {t("admin.mailbox_page.send")}
          </Button>
        </>
      }
    >
      <div className="space-y-4 py-2">
        <div className="space-y-1.5">
          <span className={LABEL}>{t("admin.mailbox_page.channel")}</span>
          <Select
            value={form.channel}
            onValueChange={(value) => update({ channel: value })}
            options={MESSAGE_CHANNEL.map((value) => ({ value, label: value }))}
          />
        </div>
        <div className="space-y-1.5">
          <span className={LABEL}>{t("admin.mailbox_page.recipient")}</span>
          <Input
            value={form.recipient}
            placeholder="dev@example.com"
            onChange={(event) => update({ recipient: event.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <span className={LABEL}>{t("admin.mailbox_page.template")}</span>
          <Input
            value={form.template_code}
            onChange={(event) => update({ template_code: event.target.value })}
            className="font-mono"
          />
        </div>
        <div className="space-y-1.5">
          <span className={LABEL}>{t("admin.mailbox_page.subject")}</span>
          <Input
            value={form.subject}
            maxLength={200}
            onChange={(event) => update({ subject: event.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <span className={LABEL}>{t("admin.mailbox_page.body")}</span>
          <Textarea
            rows={5}
            value={form.body}
            maxLength={4000}
            onChange={(event) => update({ body: event.target.value })}
          />
        </div>
      </div>
    </Modal>
  );
}

export default SendTestMessageForm;