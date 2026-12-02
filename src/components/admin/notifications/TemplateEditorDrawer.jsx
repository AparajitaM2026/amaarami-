import { useState } from "react";
import { Button } from "@/components/ui/DsButton";
import { Drawer } from "@/components/ui/DsDrawer";
import { Input, Switch, Textarea } from "@/components/ui/DsFields";
import { useToast } from "@/components/ui/use-toast";
import { PLACEHOLDERS, previewOf, unknownPlaceholders } from "./templateMeta";
import { t } from "@/i18n";

/** One template: copy, channels, a live preview and "send test to me". */
export function TemplateEditorDrawer({ open, onOpenChange, value, busy, canEdit, onSave, onTest }) {
  const { toast } = useToast();
  const [draft, setDraft] = useState(value ?? {});
  const [error, setError] = useState("");
  const set = (patch) => setDraft((current) => ({ ...current, ...patch }));
  const unknown = unknownPlaceholders(draft);
  const preview = previewOf(draft);

  const save = async () => {
    setError("");
    if (unknown.length) {
      setError(t("adminNotif.template.unknown", { key: unknown[0] }));
      return;
    }
    try {
      await onSave(draft);
      onOpenChange(false);
    } catch (saveError) {
      setError(saveError?.message ?? "");
    }
  };

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={draft.name || t("adminNotif.template.edit")}
      description={draft.key}
      className="sm:max-w-2xl"
      footer={
        <div className="flex w-full flex-wrap gap-2">
          <Button
            variant="secondary"
            disabled={!canEdit || !draft.id}
            onClick={async () => {
              try {
                const result = await onTest(draft.id);
                toast({ title: t("adminNotif.template.test_sent", { to: result?.to ?? "" }) });
              } catch (testError) {
                setError(testError?.message ?? "");
                toast({ title: t("adminNotif.template.test_failed"), description: testError?.message ?? "" });
              }
            }}
          >
            {t("adminNotif.template.send_test")}
          </Button>
          <Button className="ms-auto" loading={busy} disabled={!canEdit || unknown.length > 0} onClick={save}>
            {t("common.save")}
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <Input value={draft.name ?? ""} placeholder={t("adminNotif.template.name")} onChange={(event) => set({ name: event.target.value })} />
        <Input
          value={draft.key ?? ""}
          placeholder={t("adminNotif.template.key")}
          disabled={Boolean(draft.id)}
          onChange={(event) => set({ key: event.target.value })}
        />
        <div className="flex flex-wrap gap-4">
          <Switch
            label={t("adminNotif.template.email")}
            checked={draft.channel_email === true}
            onCheckedChange={(checked) => set({ channel_email: Boolean(checked) })}
          />
          <Switch
            label={t("adminNotif.template.inapp")}
            checked={draft.channel_inapp === true}
            onCheckedChange={(checked) => set({ channel_inapp: Boolean(checked) })}
          />
          <Switch
            label={t("adminNotif.template.transactional")}
            checked={draft.is_transactional !== false}
            onCheckedChange={(checked) => set({ is_transactional: Boolean(checked) })}
          />
        </div>

        <Textarea
          rows={2}
          value={draft.email_subject ?? ""}
          placeholder={t("adminNotif.template.subject")}
          onChange={(event) => set({ email_subject: event.target.value })}
        />
        <Textarea
          rows={7}
          className="font-mono text-[13px]"
          value={draft.email_body ?? ""}
          placeholder={t("adminNotif.template.email_body")}
          onChange={(event) => set({ email_body: event.target.value })}
        />
        <Input
          value={draft.inapp_title ?? ""}
          placeholder={t("adminNotif.template.inapp_title")}
          onChange={(event) => set({ inapp_title: event.target.value })}
        />
        <Textarea
          rows={2}
          value={draft.inapp_body ?? ""}
          placeholder={t("adminNotif.template.inapp_body")}
          onChange={(event) => set({ inapp_body: event.target.value })}
        />
        <p className="text-[12px] text-ink-subtle">
          {t("adminNotif.template.allowed")} {PLACEHOLDERS.map((key) => `{{${key}}}`).join(" ")}
        </p>
        {unknown.length ? (
          <p className="rounded-field border border-danger/40 bg-danger/10 px-2.5 py-1.5 text-[12px] text-danger">
            {t("adminNotif.template.unknown", { key: unknown[0] })}
          </p>
        ) : null}

        <section className="rounded-card border border-line bg-surface p-3">
          <p className="text-[12px] uppercase tracking-[0.06em] text-ink-subtle">
            {t("adminNotif.template.preview")}
          </p>
          <p className="mt-2 text-[13px] font-semibold text-ink">{preview.inapp_title || preview.email_subject}</p>
          <p className="mt-1 whitespace-pre-wrap text-[13px] text-ink-muted">{preview.inapp_body || preview.email_body}</p>
          {draft.channel_email ? (
            <p className="mt-2 border-t border-line pt-2 text-[12px] text-ink-subtle">
              {t("adminNotif.template.subject_preview")} {preview.email_subject}
            </p>
          ) : null}
        </section>

        {error ? <p className="text-[13px] text-danger">{error}</p> : null}
      </div>
    </Drawer>
  );
}

export default TemplateEditorDrawer;