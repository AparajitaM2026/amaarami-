import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ImagePlus, X } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { Input, Select, Textarea } from "@/components/ui/DsFields";
import { adapter } from "@/api/adapter";
import { useAuth } from "@/lib/AuthContext";
import { useCreateTicket } from "@/hooks/useSupport";
import { useHelpSearch } from "@/hooks/useHelp";
import { SELLS_PLANS } from "@/config/access";
import { t } from "@/i18n";

const MAX_ATTACHMENTS = 3;
const ACCEPT = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;

const CATEGORIES = [
  ...(!SELLS_PLANS ? [] : [{ value: "billing", label: t("help.category.billing") }]),
  { value: "playback", label: t("help.category.playback") },
  { value: "account", label: t("help.category.account") },
  { value: "content", label: t("help.category.content") },
  { value: "technical", label: t("help.category.technical") },
  { value: "other", label: t("help.category.other") },
];

/** "These might help": articles that match the subject as it is typed. */
function SuggestedArticles({ subject }) {
  const search = useHelpSearch(subject, { limit: 3 });
  const rows = search.data?.items ?? [];
  if (!subject.trim() || rows.length === 0) return null;
  return (
    <div className="rounded-card border border-line bg-surface-elevated p-3">
      <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-ink-subtle">
        {t("help.contact.suggestions")}
      </p>
      <ul className="mt-2 space-y-1.5">
        {rows.map((article) => (
          <li key={article.id}>
            <Link
              to="/help/article/$slug"
              params={{ slug: article.slug }}
              className="text-sm text-brand hover:underline"
            >
              {article.title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The contact form: signed in (with screenshots) or the public version. */
export function ContactSupportForm({ defaultCategory = "other" }) {
  const { isAuthenticated } = useAuth();
  const mutation = useCreateTicket({ publicForm: !isAuthenticated });
  const [form, setForm] = useState({
    subject: "",
    category: defaultCategory,
    message: "",
    contact_name: "",
    contact_email: "",
  });
  const [attachments, setAttachments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [created, setCreated] = useState(null);

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const addFiles = async (event) => {
    const files = Array.from(event.target.files ?? []).slice(0, MAX_ATTACHMENTS - attachments.length);
    event.target.value = "";
    setUploadError("");
    for (const file of files) {
      if (!ACCEPT.includes(file.type)) {
        setUploadError(t("help.attach.type"));
        continue;
      }
      if (file.size > MAX_BYTES) {
        setUploadError(t("help.attach.size"));
        continue;
      }
      setUploading(true);
      try {
        const result = await adapter.files.uploadPrivate(file);
        setAttachments((current) => [...current, result.file_uri]);
      } catch (error) {
        setUploadError(error?.message ?? t("help.attach.failed"));
      } finally {
        setUploading(false);
      }
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    const data = await mutation.mutateAsync({
      subject: form.subject.trim(),
      category: form.category,
      message: form.message.trim(),
      contact_name: form.contact_name.trim(),
      contact_email: form.contact_email.trim(),
      attachments,
    });
    setCreated(data);
  };

  if (created) {
    return (
      <div className="rounded-card border border-success/30 bg-success/10 p-5">
        <h3 className="font-display text-[18px] font-semibold text-ink">{t("help.contact.received_title")}</h3>
        <p className="mt-1 text-sm text-ink-muted">
          {t("help.contact.received_body", { number: created.ticket_number })}
        </p>
        {isAuthenticated ? (
          <Link
            to="/account/support"
            className="mt-4 inline-flex h-9 items-center rounded-field border border-line bg-surface-elevated px-3 text-sm font-medium text-ink transition-colors hover:border-white/25"
          >
            {t("help.contact.my_requests")}
          </Link>
        ) : null}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {!isAuthenticated ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="contact-name" className="mb-1 block text-[13px] text-ink-muted">
              {t("help.contact.name")}
            </label>
            <Input id="contact-name" required maxLength={160} value={form.contact_name} onChange={set("contact_name")} />
          </div>
          <div>
            <label htmlFor="contact-email" className="mb-1 block text-[13px] text-ink-muted">
              {t("help.contact.email")}
            </label>
            <Input id="contact-email" type="email" required value={form.contact_email} onChange={set("contact_email")} />
          </div>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-subject" className="mb-1 block text-[13px] text-ink-muted">
            {t("help.contact.subject")}
          </label>
          <Input id="contact-subject" required maxLength={120} value={form.subject} onChange={set("subject")} />
        </div>
        <div>
          <label htmlFor="contact-category" className="mb-1 block text-[13px] text-ink-muted">
            {t("help.contact.category")}
          </label>
          <Select
            id="contact-category"
            value={form.category}
            onValueChange={(value) => setForm((current) => ({ ...current, category: value }))}
            options={CATEGORIES}
          />
        </div>
      </div>

      {isAuthenticated ? <SuggestedArticles subject={form.subject} /> : null}

      <div>
        <label htmlFor="contact-message" className="mb-1 block text-[13px] text-ink-muted">
          {t("help.contact.message")}
        </label>
        <Textarea
          id="contact-message"
          required
          rows={6}
          maxLength={5000}
          value={form.message}
          onChange={set("message")}
          placeholder={t("help.contact.message_placeholder")}
        />
      </div>

      {isAuthenticated ? (
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-field border border-line bg-surface px-3 py-2 text-sm text-ink transition-colors hover:border-white/25">
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
              {t("help.attach.add")}
              <input type="file" accept={ACCEPT.join(",")} multiple className="sr-only" onChange={addFiles} disabled={uploading || attachments.length >= MAX_ATTACHMENTS} />
            </label>
            <span className="text-[12px] text-ink-subtle">{t("help.attach.hint", { left: MAX_ATTACHMENTS - attachments.length })}</span>
          </div>
          {attachments.length ? (
            <ul className="mt-2 space-y-1">
              {attachments.map((uri, index) => (
                <li key={uri} className="flex items-center justify-between gap-2 rounded-field bg-white/5 px-2.5 py-1.5 text-[12px] text-ink-muted">
                  <span>{t("help.attach.image_n", { n: index + 1 })}</span>
                  <button
                    type="button"
                    aria-label={t("common.remove")}
                    onClick={() => setAttachments((current) => current.filter((item) => item !== uri))}
                    className="text-ink-muted hover:text-danger"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {uploadError ? <p className="mt-1 text-[12px] text-danger">{uploadError}</p> : null}
        </div>
      ) : null}

      {mutation.isError ? (
        <p role="alert" className="rounded-field border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
          {mutation.error?.code === "rate_limited" ? t("help.contact.rate_limited") : mutation.error?.message}
        </p>
      ) : null}

      <Button type="submit" loading={mutation.isPending || uploading}>
        {t("help.contact.send")}
      </Button>
    </form>
  );
}

export default ContactSupportForm;