import { useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { Textarea } from "@/components/ui/DsFields";
import { adapter } from "@/api/adapter";
import { t } from "@/i18n";

const ACCEPT = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;

/** The reply box: text plus up to three private screenshots. */
export function TicketComposer({ onSubmit, busy, disabled, disabledNote, placeholder }) {
  const [body, setBody] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  if (disabled) {
    return <p className="rounded-field border border-line bg-surface px-3 py-2.5 text-sm text-ink-muted">{disabledNote}</p>;
  }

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

  const submit = async (event) => {
    event.preventDefault();
    await onSubmit({ body: body.trim(), attachments });
    setBody("");
    setAttachments([]);
  };

  return (
    <form onSubmit={submit} className="space-y-2">
      <Textarea
        required
        rows={4}
        maxLength={5000}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        placeholder={placeholder ?? t("support.reply_placeholder")}
      />
      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-field border border-line bg-surface px-2.5 py-1.5 text-[13px] text-ink-muted transition-colors hover:border-white/25 hover:text-ink">
          <ImagePlus className="h-4 w-4" aria-hidden="true" />
          {t("help.attach.add")}
          <input type="file" accept={ACCEPT.join(",")} multiple className="sr-only" onChange={addFiles} disabled={uploading || attachments.length >= 3} />
        </label>
        {attachments.map((uri, index) => (
          <span key={uri} className="inline-flex items-center gap-1 rounded-field bg-white/5 px-2 py-1 text-[12px] text-ink-muted">
            {t("help.attach.image_n", { n: index + 1 })}
            <button type="button" aria-label={t("common.remove")} onClick={() => setAttachments((c) => c.filter((item) => item !== uri))}>
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          </span>
        ))}
        <Button type="submit" size="sm" loading={busy || uploading} className="ms-auto">
          {t("support.send_reply")}
        </Button>
      </div>
      {error ? <p className="text-[12px] text-danger">{error}</p> : null}
    </form>
  );
}

export default TicketComposer;