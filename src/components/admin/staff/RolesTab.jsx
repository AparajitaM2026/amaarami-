import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/DsBadge";
import { Button } from "@/components/ui/DsButton";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DataTable } from "@/components/ui/DataTable";
import { QueryState } from "@/components/ui/QueryState";
import { RoleEditorModal } from "@/components/admin/staff/RoleEditorModal";
import { ROLES_KEY, useRoles } from "@/hooks/useRoles";
import { useAccess } from "@/hooks/useAccess";
import { ACCESS_KEY } from "@/hooks/useAccess";
import { STAFF_KEY } from "@/hooks/useStaff";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { roleService } from "@/services/roleService";
import { t } from "@/i18n";

/** The Roles tab: every role with its grant count and its people. */
export function RolesTab() {
  const query = useRoles();
  const access = useAccess();
  const [editor, setEditor] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const remove = useServiceMutation(roleService.remove, {
    successMessageKey: "admin.roles_page.deleted",
    invalidateKeys: [ROLES_KEY, STAFF_KEY, ACCESS_KEY],
  });

  const columns = [
    {
      key: "name",
      header: t("admin.roles_page.name"),
      render: (row) => <span className="text-[13px] font-medium text-ink">{row.name}</span>,
    },
    {
      key: "description",
      header: t("admin.roles_page.description"),
      render: (row) => <span className="text-[13px] text-ink-muted">{row.description}</span>,
    },
    {
      key: "is_system",
      header: t("admin.roles_page.system"),
      render: (row) =>
        row.is_system ? <Badge variant="info">{t("admin.roles_page.system")}</Badge> : <span>—</span>,
    },
    {
      key: "user_count",
      header: t("admin.roles_page.users"),
      render: (row) => <Badge>{row.user_count ?? 0}</Badge>,
    },
    {
      key: "actions",
      header: "",
      className: "text-end",
      render: (row) => (
        <div className="flex items-center justify-end gap-1">
          {access.can("staff_roles", "edit") ? (
            <Button variant="ghost" size="sm" onClick={() => setEditor({ id: row.id })}>
              {t("common.edit")}
            </Button>
          ) : null}
          {access.can("staff_roles", "delete") ? (
            <span title={row.is_system ? t("admin.roles_page.system_locked") : undefined}>
              <Button
                variant="ghost"
                size="sm"
                disabled={row.is_system}
                onClick={() => setDeleting(row)}
                aria-label={t("admin.roles_page.delete")}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </Button>
            </span>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div>
      <div className="mb-4 flex justify-end">
        {access.can("staff_roles", "create") ? (
          <Button size="sm" onClick={() => setEditor({ id: null })}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t("admin.roles_page.new_role")}
          </Button>
        ) : null}
      </div>

      <QueryState
        query={query}
        isEmpty={(rows) => rows.length === 0}
        empty={{
          title: t("admin.roles_page.empty_title"),
          message: t("admin.roles_page.empty_message"),
        }}
      >
        {(data) => <DataTable columns={columns} rows={data.items} />}
      </QueryState>

      <RoleEditorModal
        open={Boolean(editor)}
        roleId={editor?.id ?? null}
        onOpenChange={(open) => {
          if (!open) setEditor(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title={t("admin.roles_page.delete_title")}
        description={
          deleting ? t("admin.roles_page.delete_body", { name: deleting.name }) : undefined
        }
        confirmLabel={t("admin.roles_page.delete")}
        onConfirm={async () => {
          await remove.mutateAsync(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}

export default RolesTab;