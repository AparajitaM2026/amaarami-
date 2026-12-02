import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/DsBadge";
import { Button } from "@/components/ui/DsButton";
import { DataTable } from "@/components/ui/DataTable";
import { Select } from "@/components/ui/DsFields";
import { useToast } from "@/components/ui/use-toast";
import { TemplateEditorDrawer } from "./TemplateEditorDrawer";
import { useTemplates, useTemplateMutations } from "@/hooks/useNotificationAdmin";
import { useAccess } from "@/hooks/useAccess";
import { t } from "@/i18n";

const EMPTY = {
  name: "",
  key: "",
  channel_email: true,
  channel_inapp: true,
  email_subject: "",
  email_body: "",
  inapp_title: "",
  inapp_body: "",
  deep_link: "",
  is_transactional: true,
  is_active: true,
  language: "en",
};

const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "ar", label: "العربية" },
  { value: "hi", label: "हिन्दी" },
  { value: "bn", label: "বাংলা" },
];

/**
 * Templates tab: every message the platform can send, editable with a preview.
 * One key per row; the language selector shows that language's version, and a
 * missing one is generated as an AI draft from the English original.
 */
export function TemplatesPanel() {
  const { toast } = useToast();
  const access = useAccess();
  const canEdit = access.can("templates", "edit");
  const query = useTemplates();
  const { save, test, generateTranslation } = useTemplateMutations();
  const [open, setOpen] = useState({ open: false, value: null });
  const [language, setLanguage] = useState("en");

  const grouped = useMemo(() => {
    const map = new Map();
    for (const row of query.data?.items ?? []) {
      const code = row.language || "en";
      const entry = map.get(row.key) ?? { key: row.key, name: row.name, versions: {}, english: null };
      entry.versions[code] = row;
      if (code === "en") {
        entry.english = row;
        entry.name = row.name;
      }
      map.set(row.key, entry);
    }
    return [...map.values()].map((entry) => ({
      ...entry,
      row: entry.versions[language] ?? entry.english,
      version: entry.versions[language] ?? null,
    }));
  }, [query.data, language]);

  const languageLabel = LANGUAGES.find((item) => item.value === language)?.label ?? language;

  const generate = async (entry) => {
    const source = entry.english ?? entry.row;
    try {
      await generateTranslation.mutateAsync({ id: source?.id, language });
      toast({ title: t("adminNotif.template.generated", { language: languageLabel }) });
    } catch (error) {
      toast({
        title: t("adminNotif.template.generate_failed"),
        description: error?.message ?? "",
        variant: "destructive",
      });
    }
  };

  const edit = (entry) => {
    if (entry.version) {
      setOpen({ open: true, value: entry.version });
      return;
    }
    const base = entry.english ?? EMPTY;
    setOpen({
      open: true,
      value: { ...base, id: undefined, language, name: base.name ?? "", key: base.key },
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink-muted">{t("adminNotif.template.hint")}</p>
        <div className="flex items-center gap-2">
          <span className="text-[12px] uppercase tracking-[0.06em] text-ink-subtle">
            {t("adminNotif.template.language")}
          </span>
          <Select
            value={language}
            onValueChange={setLanguage}
            options={LANGUAGES}
            ariaLabel={t("adminNotif.template.language")}
            className="h-9 w-40"
          />
          <Button size="sm" disabled={!canEdit} onClick={() => setOpen({ open: true, value: EMPTY })}>
            {t("adminNotif.template.new")}
          </Button>
        </div>
      </div>

      <DataTable
        loading={query.isPending}
        error={query.isError ? query.error?.message : null}
        onRetry={query.refetch}
        rows={grouped}
        emptyTitle={t("adminNotif.template.empty")}
        columns={[
          { key: "name", header: t("adminNotif.template.name"), render: (row) => row.name },
          {
            key: "key",
            header: t("adminNotif.template.key"),
            render: (row) => <span className="font-mono text-[12px] text-ink-muted">{row.key}</span>,
          },
          {
            key: "language",
            header: t("adminNotif.template.language"),
            render: (row) =>
              row.version ? (
                <Badge variant="success">{languageLabel}</Badge>
              ) : (
                <Badge variant="neutral">{t("adminNotif.template.missing")}</Badge>
              ),
          },
          {
            key: "channels",
            header: t("adminNotif.template.channels"),
            render: (row) => (
              <span className="flex flex-wrap gap-1">
                {row.row?.channel_email ? <Badge variant="info">{t("adminNotif.template.email")}</Badge> : null}
                {row.row?.channel_inapp ? <Badge variant="neutral">{t("adminNotif.template.inapp")}</Badge> : null}
              </span>
            ),
          },
          {
            key: "actions",
            header: "",
            render: (row) => (
              <span className="flex flex-wrap justify-end gap-2">
                {row.row ? (
                  <Button size="sm" variant="secondary" onClick={() => edit(row)}>
                    {canEdit ? t("common.edit") : t("common.view")}
                  </Button>
                ) : null}
                {canEdit && language !== "en" ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={
                      generateTranslation.isPending && generateTranslation.variables?.id === (row.english ?? row.row)?.id
                    }
                    onClick={() => generate(row)}
                  >
                    {t("adminNotif.template.generate")}
                  </Button>
                ) : null}
              </span>
            ),
          },
        ]}
      />

      {open.open ? (
        <TemplateEditorDrawer
          open={open.open}
          value={open.value}
          canEdit={canEdit}
          busy={save.isPending}
          onOpenChange={(next) => setOpen((current) => ({ ...current, open: next }))}
          onTest={async (id) => {
            const result = await test.mutateAsync(id);
            toast({ title: t("adminNotif.template.test_sent", { to: result?.to ?? "" }) });
            return result;
          }}
          onSave={async (draft) => {
            await save.mutateAsync({ ...draft, language: draft.language || language });
            toast({ title: t("adminNotif.template.saved") });
          }}
        />
      ) : null}
    </div>
  );
}

export default TemplatesPanel;