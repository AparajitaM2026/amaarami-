import { AttachmentLink } from "@/components/help/AttachmentLink";
import { formatLocal } from "@/domain/dates";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/** The conversation. Internal notes are never sent to a customer by the API. */
export function TicketThread({ messages, customerLabel }) {
  if (!messages?.length) return null;
  return (
    <ol className="space-y-3">
      {messages.map((message) => {
        const mine = message.author_type === "customer";
        return (
          <li
            key={message.id}
            className={cn(
              "rounded-card border p-3.5",
              mine ? "border-line bg-surface" : "border-brand/25 bg-brand/5",
              message.is_internal_note && "border-warning/40 bg-warning/10",
            )}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-[13px] font-medium text-ink">
                {mine ? customerLabel ?? t("support.you") : message.author_name || t("support.team")}
                {message.is_internal_note ? (
                  <span className="ms-2 rounded-full bg-warning/20 px-2 py-0.5 text-[11px] text-warning">
                    {t("support.internal_note")}
                  </span>
                ) : null}
              </span>
              <span className="text-[12px] text-ink-subtle">
                {formatLocal(message.created_at, { dateStyle: "medium", timeStyle: "short" })}
              </span>
            </div>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink-muted">{message.body}</p>
            {message.attachments?.length ? (
              <div className="mt-2 flex flex-wrap gap-2">
                {message.attachments.map((uri, index) => (
                  <AttachmentLink key={uri} fileUri={uri} index={index} />
                ))}
              </div>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

export default TicketThread;