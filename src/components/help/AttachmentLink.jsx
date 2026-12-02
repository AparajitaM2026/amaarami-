import { useEffect, useState } from "react";
import { Paperclip } from "lucide-react";
import { adapter } from "@/api/adapter";
import { t } from "@/i18n";

/** A private attachment: the stored file_uri is signed for a short window. */
export function AttachmentLink({ fileUri, index }) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    adapter.files
      .signedUrl(fileUri, 600)
      .then((result) => {
        if (!cancelled) setUrl(result.signed_url);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [fileUri]);

  return (
    <a
      href={url || undefined}
      target="_blank"
      rel="noreferrer"
      aria-disabled={!url}
      className="inline-flex items-center gap-1.5 rounded-field border border-line bg-surface-elevated px-2 py-1 text-[12px] text-ink-muted transition-colors hover:text-ink"
    >
      <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
      {failed ? t("help.attach.unavailable") : t("help.attach.image_n", { n: index + 1 })}
    </a>
  );
}

export default AttachmentLink;