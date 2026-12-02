import { useState } from "react";
import { Button } from "@/components/ui/DsButton";
import { Input, Select, Textarea } from "@/components/ui/DsFields";
import { useRequestTitle } from "@/hooks/useContentRequests";
import { t } from "@/i18n";

const TYPES = [
  { value: "unknown", label: t("help.requests.type_unknown") },
  { value: "movie", label: t("help.requests.type_movie") },
  { value: "series", label: t("help.requests.type_series") },
];

/** "Request a title" — one form for /account/requests, /help and empty search. */
export function RequestTitleForm({ onDone }) {
  const mutation = useRequestTitle();
  const [form, setForm] = useState({ requested_title: "", content_type: "unknown", year: "", note: "" });
  const [result, setResult] = useState(null);

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setResult(null);
    const data = await mutation.mutateAsync({
      requested_title: form.requested_title.trim(),
      content_type: form.content_type,
      year: form.year ? Number(form.year) : null,
      note: form.note.trim(),
    });
    setResult(data);
    setForm({ requested_title: "", content_type: "unknown", year: "", note: "" });
    onDone?.(data);
  };

  if (result) {
    return (
      <div className="rounded-card border border-success/30 bg-success/10 p-4">
        <p className="text-sm text-ink">
          {result.already_voted
            ? t("help.requests.already_voted")
            : result.deduped
              ? t("help.requests.vote_added", { count: result.vote_count ?? 2 })
              : t("help.requests.created")}
        </p>
        <Button variant="ghost" size="sm" className="mt-3" onClick={() => setResult(null)}>
          {t("help.requests.another")}
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div>
        <label htmlFor="request-title" className="mb-1 block text-[13px] text-ink-muted">
          {t("help.requests.title_field")}
        </label>
        <Input
          id="request-title"
          required
          maxLength={160}
          value={form.requested_title}
          onChange={set("requested_title")}
          placeholder={t("help.requests.title_placeholder")}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="request-type" className="mb-1 block text-[13px] text-ink-muted">
            {t("help.requests.type")}
          </label>
          <Select id="request-type" value={form.content_type} onValueChange={(value) => setForm((c) => ({ ...c, content_type: value }))} options={TYPES} />
        </div>
        <div>
          <label htmlFor="request-year" className="mb-1 block text-[13px] text-ink-muted">
            {t("help.requests.year")}
          </label>
          <Input id="request-year" type="number" min="1900" max="2100" value={form.year} onChange={set("year")} />
        </div>
      </div>
      <div>
        <label htmlFor="request-note" className="mb-1 block text-[13px] text-ink-muted">
          {t("help.requests.note")}
        </label>
        <Textarea id="request-note" rows={3} maxLength={300} value={form.note} onChange={set("note")} />
      </div>
      {mutation.isError ? (
        <p role="alert" className="text-sm text-danger">
          {mutation.error?.code === "rate_limited" ? t("help.requests.limit") : mutation.error?.message}
        </p>
      ) : null}
      <Button type="submit" loading={mutation.isPending}>
        {t("help.requests.submit")}
      </Button>
    </form>
  );
}

export default RequestTitleForm;