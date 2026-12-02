import { useState } from "react";
import { Plus, ScrollText } from "lucide-react";
import { Badge } from "@/components/ui/DsBadge";
import { Button } from "@/components/ui/DsButton";
import { DataTable } from "@/components/ui/DataTable";
import { QueryState } from "@/components/ui/QueryState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { LegalDocumentModal } from "@/components/admin/settings/LegalDocumentModal";
import { useAccess } from "@/hooks/useAccess";
import { useAdminLegalDocuments } from "@/hooks/useLegalDocuments";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { legalService } from "@/services/legalService";
import { ADMIN_LEGAL_KEY } from "@/hooks/useLegalDocuments";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

/** Settings → Legal documents: every version, with drafts and publication. */
export function LegalDocumentsTab() {
  const access = useAccess();
  const canEdit = access.can("settings", "edit");
  const query = useAdminLegalDocuments();
  const [editing, setEditing] = useState(null);
  const [publishing, setPublishing] = useState(null);

  const publish = useServiceMutation(legalService.publish, {
    successMessageKey: "admin.legal_page.published_toast",
    invalidateKeys: [ADMIN_LEGAL_KEY, ["legal", "document"]],
  });

  const columns = [
    {
      key: "doc_type",
      header: t("admin.legal_page.doc_type"),
      render: (row) => <span className="text-sm">{t(`legal.types.${row.doc_type}`)}</span>,
    },
    { key: "market", header: t("admin.legal_page.market"), render: (row) => row.market ?? "—" },
    {
      key: "version",
      header: t("admin.legal_page.version"),
      render: (row) => <span className="font-mono text-[13px]">{row.version}</span>,
    },
    {
      key: "status",
      header: t("admin.legal_page.status"),
      render: (row) =>
        row.published_at ? (
          <Badge variant="success">{t("admin.legal_page.published")}</Badge>
        ) : (
          <Badge variant="warning">{t("admin.legal_page.draft")}</Badge>
        ),
    },
    {
      key: "updated_date",
      header: t("admin.settings_page.updated"),
      render: (row) => (
        <span className="whitespace-nowrap text-[12px] text-ink-muted">
          {formatLocal(row.updated_date)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "text-end",
      render: (row) =>
        canEdit ? (
          <div className="flex justify-end gap-1">
            <Button variant="ghost" size="sm" onClick={() => setEditing(row)}>
              {t("common.edit")}
            </Button>
            {!row.published_at ? (
              <Button variant="ghost" size="sm" onClick={() => setPublishing(row)}>
                {t("admin.legal_page.publish")}
              </Button>
            ) : null}
          </div>
        ) : null,
    },
  ];

  return (
    <div>
      {canEdit ? (
        <div className="mb-4 flex justify-end">
          <Button size="sm" onClick={() => setEditing({})}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t("admin.legal_page.new")}
          </Button>
        </div>
      ) : null}

      <QueryState
        query={query}
        isEmpty={(rows) => rows.length === 0}
        empty={{
          icon: ScrollText,
          title: t("admin.legal_page.empty_title"),
          message: t("admin.legal_page.empty_message"),
        }}
      >
        {(data) => <DataTable columns={columns} rows={data.items} />}
      </QueryState>

      <LegalDocumentModal
        document={editing}
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(publishing)}
        onOpenChange={(open) => {
          if (!open) setPublishing(null);
        }}
        title={t("admin.legal_page.publish_title")}
        description={t("admin.legal_page.publish_message")}
        confirmLabel={t("admin.legal_page.publish")}
        danger={false}
        onConfirm={async () => {
          await publish.mutateAsync(publishing.id);
          setPublishing(null);
        }}
      />
    </div>
  );
}

export default LegalDocumentsTab;