import { useRef, useState } from "react";
import { Link2, List, ListOrdered } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { Drawer } from "@/components/ui/DsDrawer";
import { Input, Select, Textarea } from "@/components/ui/DsFields";
import { Tabs, TabPanel } from "@/components/ui/DsTabs";
import { ArticleBody } from "@/components/help/ArticleBody";
import { t } from "@/i18n";

const EMPTY = {
  id: "",
  title: "",
  slug: "",
  category_id: "",
  summary: "",
  body: "",
  keywords: [],
  status: "draft",
  sort_order: 0,
};

/** Wrap the current selection in markdown markers (or insert them). */
function surround(textarea, before, after = before) {
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const value = textarea.value;
  const selected = value.slice(start, end) || t("adminHelp.editor.placeholder_word");
  const next = `${value.slice(0, start)}${before}${selected}${after}${value.slice(end)}`;
  textarea.value = next;
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
  textarea.focus();
  textarea.setSelectionRange(start + before.length, start + before.length + selected.length);
}

/** The article editor: markdown with a toolbar, a live preview and its status. */
export function ArticleEditorDrawer({ open, onOpenChange, value, categories = [], busy, onSave }) {
  const [draft, setDraft] = useState(value ?? EMPTY);
  const [keywords, setKeywords] = useState((value?.keywords ?? []).join(", "));
  const [error, setError] = useState("");
  const bodyRef = useRef(null);

  const set = (patch) => setDraft((current) => ({ ...current, ...patch }));
  const tools = [
    { key: "h2", label: "H2", run: () => surround(bodyRef.current, "## ") },
    { key: "bold", label: "B", run: () => surround(bodyRef.current, "**") },
    { key: "italic", label: "I", run: () => surround(bodyRef.current, "_") },
    { key: "ul", label: <List className="h-3.5 w-3.5" />, run: () => surround(bodyRef.current, "- ") },
    { key: "ol", label: <ListOrdered className="h-3.5 w-3.5" />, run: () => surround(bodyRef.current, "1. ") },
    { key: "link", label: <Link2 className="h-3.5 w-3.5" />, run: () => surround(bodyRef.current, "[", "](https://)") },
  ];

  const save = async () => {
    setError("");
    try {
      await onSave({
        ...draft,
        keywords: keywords.split(",").map((item) => item.trim()).filter(Boolean),
      });
      onOpenChange(false);
    } catch (saveError) {
      setError(saveError?.message ?? "");
    }
  };

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={draft.id ? t("adminHelp.edit_article") : t("adminHelp.new_article")}
      className="sm:max-w-2xl"
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button loading={busy} onClick={save}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Input
          value={draft.title}
          maxLength={160}
          placeholder={t("adminHelp.article_title")}
          onChange={(event) => set({ title: event.target.value })}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            value={draft.category_id}
            onValueChange={(next) => set({ category_id: next })}
            options={categories.map((row) => ({ value: row.id, label: row.name }))}
            placeholder={t("adminHelp.category")}
          />
          <Select
            value={draft.status}
            onValueChange={(next) => set({ status: next })}
            options={[
              { value: "draft", label: t("adminHelp.status.draft") },
              { value: "published", label: t("adminHelp.status.published") },
              { value: "archived", label: t("adminHelp.status.archived") },
            ]}
          />
        </div>
        <Input
          value={draft.summary}
          maxLength={300}
          placeholder={t("adminHelp.summary")}
          onChange={(event) => set({ summary: event.target.value })}
        />
        <Input
          value={keywords}
          placeholder={t("adminHelp.keywords")}
          onChange={(event) => setKeywords(event.target.value)}
        />
        <Input
          value={draft.slug}
          placeholder={t("adminHelp.slug")}
          onChange={(event) => set({ slug: event.target.value })}
        />

        <Tabs
          defaultValue="write"
          items={[
            { value: "write", label: t("adminHelp.editor.write") },
            { value: "preview", label: t("adminHelp.editor.preview") },
          ]}
        >
          <TabPanel value="write">
            <div className="flex flex-wrap gap-1 rounded-field border border-line bg-surface p-1">
              {tools.map((tool) => (
                <button
                  key={tool.key}
                  type="button"
                  onClick={tool.run}
                  className="rounded-[6px] px-2 py-1 text-[12px] font-semibold text-ink-muted hover:bg-white/10 hover:text-ink"
                >
                  {tool.label}
                </button>
              ))}
            </div>
            <Textarea
              ref={bodyRef}
              className="mt-2 font-mono text-[13px]"
              rows={14}
              value={draft.body}
              placeholder={t("adminHelp.body")}
              onChange={(event) => set({ body: event.target.value })}
            />
          </TabPanel>
          <TabPanel value="preview">
            <div className="rounded-card border border-line bg-surface p-4">
              <ArticleBody markdown={draft.body} />
            </div>
          </TabPanel>
        </Tabs>

        {draft.id ? (
          <p className="text-[12px] text-ink-subtle">
            {t("adminHelp.helpful", { yes: value?.helpful_yes ?? 0, no: value?.helpful_no ?? 0 })}
          </p>
        ) : null}
        {error ? <p className="text-[13px] text-danger">{error}</p> : null}
      </div>
    </Drawer>
  );
}

export default ArticleEditorDrawer;