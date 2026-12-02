import { useState } from "react";
import { EyeOff, ImagePlus, MessageSquare, X } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { Select, Textarea } from "@/components/ui/DsFields";
import { adapter } from "@/api/adapter";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

const ACCEPT = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;

/** Fill a canned reply's placeholders from the ticket on screen. */
export function fillCanned(body, { ticket, planName }) {
  const data = {
    customer_name: ticket?.contact_name ?? "",
    ticket_number: ticket?.ticket_number ?? "",
    plan_name: planName ?? "",
    help_url: `${typeof window === "undefined" ? "" : window.location.origin}/help`,
  };
  return String(body ?? "").replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key) => data[key] ?? "");
}

/** Staff reply box: public reply or internal note, canned replies, screenshots. */
export function StaffReplyComposer({ ticket, planName, canned = [], busy, onSubmit }) {
  const [body, setBody] = useState("");
  const [internal, setInternal] = useState(false);
  const [status, setStatus] = useState("pending_customer");
  const [attachments, setAttachments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const addFiles = async (event) => {
    const files = Array.from(event.target.files ?? []).slice(0, 3 - attachments.length);
    event.target.value = "";
    setError("");
    for (const file of files) {
      if (!ACCEPT.includes(file.type)) {
        setError(t("help.attach.type"));
        continue;
      }
      if (file.size > MAX_BYTES) {
        setError(t("help.attach.size"));
        continue;
      }
      setUploading(true);
      try {
        const result = await adapter.files.uploadPrivate(file);
        setAttachments((current) => [...current, result.file_uri]);
      } catch (uploadError) {
        setError(uploadError?.message ?? t("help.attach.failed"));
      } finally {
        setUploading(false);
      }
    }
  };

  const submit = async () => {
    if (!body.trim()) return;
    await onSubmit({
      body: body.trim(),
      is_internal_note: internal,
      attachments,
      ...(internal ? {} : { status }),
    });
    setBody("");
    setAttachments([]);
    setInternal(false);
  };

  return (
    <div
      className={cn(
        "rounded-card border p-3.5",
        internal ? "border-warning/50 bg-warning/5" : "border-line bg-surface",
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-field border border-line p-1">
          <button
            type="button"
            onClick={() => setInternal(false)}
            className={cn(
              "rounded-[6px] px-2.5 py-1 text-[13px]",
              internal ? "text-ink-muted" : "bg-surface-elevated text-ink",
            )}
          >
            <MessageSquare className="me-1 inline h-3.5 w-3.5" aria-hidden="true" />
            {t("adminSupport.detail.reply")}
          </button>
          <button
            type="button"
            onClick={() => setInternal(true)}
            className={cn(
              "rounded-[6px] px-2.5 py-1 text-[13px]",
              internal ? "bg-warning/20 text-warning" : "text-ink-muted",
            )}
          >
            <EyeOff className="me-1 inline h-3.5 w-3.5" aria-hidden="true" />
            {t("adminSupport.detail.internal")}
          </button>
        </div>
        {canned.length ? (
          <Select
            className="h-9 w-auto min-w-[180px]"
            value=""
            ariaLabel={t("adminSupport.detail.canned")}
            placeholder={t("adminSupport.detail.canned")}
            onValueChange={(next) => {
              const picked = canned.find((row) => row.id === next);
              if (picked) setBody(fillCanned(picked.body, { ticket, planName }));
            }}
            options={canned.map((row) => ({ value: row.id, label: row.title }))}
          />
        ) : null}
        {!internal ? (
          <Select
            className="ms-auto h-9 w-auto min-w-[160px]"
            value={status}
            onValueChange={setStatus}
            options={[
              { value: "pending_customer", label: t("adminSupport.status.pending_customer") },
              { value: "open", label: t("adminSupport.status.open") },
              { value: "resolved", label: t("adminSupport.status.resolved") },
              { value: "closed", label: t("adminSupport.status.closed") },
            ]}
          />
        ) : null}
      </div>

      {internal ? (
        <p className="mt-2 rounded-field bg-warning/15 px-2.5 py-1.5 text-[12px] font-medium text-warning">
          {t("adminSupport.detail.internal_hint")}
        </p>
      ) : null}

      <Textarea
        className="mt-2"
        rows={4}
        maxLength={5000}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        placeholder={internal ? t("adminSupport.detail.internal_placeholder") : t("adminSupport.detail.reply_placeholder")}
      />

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-field border border-line bg-surface-elevated px-2.5 py-1.5 text-[13px] text-ink-muted">
          <ImagePlus className="h-4 w-4" aria-hidden="true" />
          {t("help.attach.add")}
          <input
            type="file"
            accept={ACCEPT.join(",")}
            multiple
            className="sr-only"
            onChange={addFiles}
            disabled={uploading || attachments.length >= 3}
          />
        </label>
        {attachments.map((uri, index) => (
          <span
            key={uri}
            className="inline-flex items-center gap-1 rounded-field bg-white/5 px-2 py-1 text-[12px] text-ink-muted"
          >
            {t("help.attach.image_n", { n: index + 1 })}
            <button
              type="button"
              aria-label={t("common.remove")}
              onClick={() => setAttachments((current) => current.filter((item) => item !== uri))}
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          </span>
        ))}
        <Button
          className="ms-auto"
          size="sm"
          variant={internal ? "secondary" : "primary"}
          loading={busy || uploading}
          disabled={!body.trim()}
          onClick={submit}
        >
          {internal ? t("adminSupport.detail.save_note") : t("adminSupport.detail.send_reply")}
        </Button>
      </div>
      {error ? <p className="mt-2 text-[12px] text-danger">{error}</p> : null}
    </div>
  );
}

export default StaffReplyComposer;