import { useState } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/DsButton";
import { Badge } from "@/components/ui/DsBadge";
import { DataTable } from "@/components/ui/DataTable";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/use-toast";
import { CannedReplyEditor } from "@/components/admin/support/CannedReplyEditor";
import { categoryLabel } from "@/components/admin/support/ticketMeta";
import { useCannedMutations, useCannedReplies } from "@/hooks/useSupport";
import { t } from "@/i18n";

const EMPTY = { id: "", title: "", body: "", category: "other", is_active: true };

/** /admin/subscribers/canned-replies — the saved answers support inserts. */
export function CannedRepliesPage() {
  const { toast } = useToast();
  const query = useCannedReplies();
  const { upsert, deactivate } = useCannedMutations();
  const [editor, setEditor] = useState({ open: false, value: EMPTY });
  const [confirm, setConfirm] = useState({ open: false, id: "" });

  const rows = query.data?.items ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("adminCanned.title")}
        subtitle={t("adminCanned.subtitle")}
        actions={
          <Button size="sm" onClick={() => setEditor({ open: true, value: EMPTY })}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t("adminCanned.new")}
          </Button>
        }
      />

      <DataTable
        loading={query.isPending}
        error={query.isError ? query.error?.message : null}
        onRetry={query.refetch}
        rows={rows}
        emptyTitle={t("adminCanned.empty")}
        columns={[
          { key: "title", header: t("adminCanned.name"), render: (row) => row.title },
          {
            key: "category",
            header: t("adminSupport.col.category"),
            render: (row) => <span className="text-ink-muted">{categoryLabel(row.category)}</span>,
          },
          {
            key: "is_active",
            header: t("adminCanned.active"),
            render: (row) =>
              row.is_active === false ? (
                <Badge variant="neutral">{t("adminCanned.inactive")}</Badge>
              ) : (
                <Badge variant="success">{t("common.on")}</Badge>
              ),
          },
          {
            key: "actions",
            header: "",
            render: (row) => (
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setEditor({ open: true, value: row })}
                >
                  {t("common.edit")}
                </Button>
                {row.is_active === false ? null : (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setConfirm({ open: true, id: row.id })}
                  >
                    {t("adminCanned.deactivate")}
                  </Button>
                )}
              </div>
            ),
          },
        ]}
      />

      {editor.open ? (
        <CannedReplyEditor
          open={editor.open}
          value={editor.value}
          busy={upsert.isPending}
          onOpenChange={(open) => setEditor((current) => ({ ...current, open }))}
          onSave={async (draft) => {
            await upsert.mutateAsync(draft);
            toast({ title: t("adminCanned.saved") });
          }}
        />
      ) : null}

      <ConfirmDialog
        open={confirm.open}
        onOpenChange={(open) => setConfirm((current) => ({ ...current, open }))}
        title={t("adminCanned.deactivate")}
        description={t("adminCanned.deactivate_body")}
        confirmLabel={t("adminCanned.deactivate")}
        onConfirm={async () => {
          await deactivate.mutateAsync(confirm.id);
          toast({ title: t("adminCanned.saved") });
        }}
      />
    </div>
  );
}

export default CannedRepliesPage;