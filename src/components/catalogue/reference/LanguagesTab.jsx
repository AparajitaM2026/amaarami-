import { useState } from "react";
import { DataTable } from "@/components/ui/DataTable";
import { Button } from "@/components/ui/DsButton";
import { Badge } from "@/components/ui/DsBadge";
import { QueryState } from "@/components/ui/QueryState";
import { LanguageModal } from "@/components/catalogue/reference/LanguageModal";
import { useLanguages } from "@/hooks/useCatalogueReference";
import { useAccess } from "@/hooks/useAccess";
import { t } from "@/i18n";

/** Languages: add and edit. */
export function LanguagesTab() {
  const query = useLanguages();
  const access = useAccess();
  const canEdit = access.can("genres_tags", "edit");
  const [editing, setEditing] = useState(null);
  const [open, setOpen] = useState(false);

  const columns = [
    { key: "code", header: t("catalogue.language.code"), className: "font-mono text-[12px]" },
    { key: "name", header: t("catalogue.language.name") },
    {
      key: "native_name",
      header: t("catalogue.language.native_name"),
      render: (row) => <span className="text-ink-muted">{row.native_name || "—"}</span>,
    },
    {
      key: "is_ui_language",
      header: t("catalogue.language.ui_language"),
      render: (row) =>
        row.is_ui_language ? (
          <Badge variant="success">{t("common.yes")}</Badge>
        ) : (
          <span className="text-ink-subtle">—</span>
        ),
    },
    {
      key: "is_rtl",
      header: t("catalogue.language.rtl"),
      render: (row) =>
        row.is_rtl ? (
          <Badge variant="info">{t("common.yes")}</Badge>
        ) : (
          <span className="text-ink-subtle">—</span>
        ),
    },
    {
      key: "actions",
      header: "",
      className: "text-end",
      render: (row) => (
        <Button
          variant="ghost"
          size="sm"
          disabled={!canEdit}
          onClick={() => {
            setEditing(row);
            setOpen(true);
          }}
        >
          {t("common.edit")}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button
          size="sm"
          disabled={!canEdit}
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
        >
          {t("catalogue.reference.new_language")}
        </Button>
      </div>

      <QueryState
        query={query}
        isEmpty={(rows) => rows.length === 0}
        empty={{
          title: t("catalogue.language.empty_title"),
          message: t("catalogue.language.empty_message"),
        }}
      >
        {() => <DataTable columns={columns} rows={query.data.items} />}
      </QueryState>

      <LanguageModal open={open} onOpenChange={setOpen} language={editing} />
    </div>
  );
}

export default LanguagesTab;