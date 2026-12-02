import { useState } from "react";
import { UserPlus } from "lucide-react";
import { Badge } from "@/components/ui/DsBadge";
import { Button } from "@/components/ui/DsButton";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DataTable } from "@/components/ui/DataTable";
import { QueryState } from "@/components/ui/QueryState";
import { AddStaffModal } from "@/components/admin/staff/AddStaffModal";
import { EditRolesDrawer } from "@/components/admin/staff/EditRolesDrawer";
import { useAccess } from "@/hooks/useAccess";
import { ACCESS_KEY } from "@/hooks/useAccess";
import { ROLES_KEY } from "@/hooks/useRoles";
import { STAFF_KEY, useStaff } from "@/hooks/useStaff";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { staffService } from "@/services/staffService";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

/** The Staff tab: who has access, their roles, their status. */
export function StaffTab({ roles = [] }) {
  const query = useStaff();
  const access = useAccess();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  const [pendingStatus, setPendingStatus] = useState(null);

  const setStatus = useServiceMutation(staffService.setStatus, {
    successMessageKey: "admin.staff_page.status_saved",
    invalidateKeys: [STAFF_KEY, ROLES_KEY, ACCESS_KEY],
  });

  const canEdit = access.can("staff_roles", "edit");

  const columns = [
    {
      key: "full_name",
      header: t("admin.staff_page.name"),
      render: (row) => (
        <span className="text-[13px] font-medium text-ink">{row.full_name || "—"}</span>
      ),
    },
    {
      key: "email",
      header: t("admin.staff_page.email"),
      render: (row) => <span className="text-[13px] text-ink-muted">{row.email}</span>,
    },
    {
      key: "roles",
      header: t("admin.staff_page.roles"),
      render: (row) =>
        row.roles?.length ? (
          <div className="flex flex-wrap gap-1">
            {row.roles.map((role) => (
              <Badge key={role.id} variant="info">
                {role.name}
              </Badge>
            ))}
          </div>
        ) : (
          <span className="text-[13px] text-ink-subtle">{t("admin.staff_page.no_roles")}</span>
        ),
    },
    {
      key: "status",
      header: t("admin.staff_page.status"),
      render: (row) => (
        <Badge variant={row.status === "active" ? "success" : "danger"}>{row.status}</Badge>
      ),
    },
    {
      key: "last_login_at",
      header: t("admin.staff_page.last_login"),
      render: (row) => (
        <span className="whitespace-nowrap text-[12px] text-ink-muted">
          {row.last_login_at ? formatLocal(row.last_login_at) : t("admin.staff_page.never")}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "text-end",
      render: (row) =>
        canEdit ? (
          <div className="flex items-center justify-end gap-1">
            <Button variant="ghost" size="sm" onClick={() => setEditing(row)}>
              {t("admin.staff_page.edit_roles")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                setPendingStatus({
                  staff: row,
                  status: row.status === "active" ? "suspended" : "active",
                })
              }
            >
              {row.status === "active" ? t("admin.staff_page.suspend") : t("admin.staff_page.activate")}
            </Button>
          </div>
        ) : null,
    },
  ];

  return (
    <div>
      <div className="mb-4 flex justify-end">
        {canEdit ? (
          <Button size="sm" onClick={() => setAdding(true)}>
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            {t("admin.staff_page.add")}
          </Button>
        ) : null}
      </div>

      <QueryState
        query={query}
        isEmpty={(rows) => rows.length === 0}
        empty={{
          title: t("admin.staff_page.empty_title"),
          message: t("admin.staff_page.empty_message"),
        }}
      >
        {(data) => <DataTable columns={columns} rows={data.items} />}
      </QueryState>

      <AddStaffModal open={adding} onOpenChange={setAdding} roles={roles} />

      <EditRolesDrawer
        staff={editing}
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
        roles={roles}
      />

      <ConfirmDialog
        open={Boolean(pendingStatus)}
        onOpenChange={(open) => {
          if (!open) setPendingStatus(null);
        }}
        danger={pendingStatus?.status === "suspended"}
        title={
          pendingStatus?.status === "suspended"
            ? t("admin.staff_page.suspend_title")
            : t("admin.staff_page.activate_title")
        }
        description={
          pendingStatus
            ? t(
                pendingStatus.status === "suspended"
                  ? "admin.staff_page.suspend_body"
                  : "admin.staff_page.activate_body",
                { name: pendingStatus.staff.full_name || pendingStatus.staff.email },
              )
            : undefined
        }
        confirmLabel={
          pendingStatus?.status === "suspended"
            ? t("admin.staff_page.suspend")
            : t("admin.staff_page.activate")
        }
        onConfirm={async () => {
          await setStatus.mutateAsync({
            user_id: pendingStatus.staff.user_id,
            status: pendingStatus.status,
          });
          setPendingStatus(null);
        }}
      />
    </div>
  );
}

export default StaffTab;