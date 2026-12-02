import { useEffect, useState } from "react";
import { Button } from "@/components/ui/DsButton";
import { Input, Textarea } from "@/components/ui/DsFields";
import { Modal } from "@/components/ui/DsModal";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { PermissionMatrix } from "@/components/admin/staff/PermissionMatrix";
import { useRole } from "@/hooks/useRoles";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { ACCESS_KEY } from "@/hooks/useAccess";
import { ROLES_KEY } from "@/hooks/useRoles";
import { roleService } from "@/services/roleService";
import { permissionsToRows, rowsToPermissions } from "@/domain/permissions";
import { t } from "@/i18n";

const SUPER_ADMIN = "Super Admin";

/** Create or edit a role: name, description and the whole grant set. */
export function RoleEditorModal({ open, onOpenChange, roleId, onSaved }) {
  const isEdit = Boolean(roleId);
  const query = useRole(open && roleId ? roleId : null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [permissions, setPermissions] = useState({});

  const role = query.data;
  const locked = role?.name === SUPER_ADMIN && role?.is_system;

  useEffect(() => {
    if (!open) return;
    if (!isEdit) {
      setName("");
      setDescription("");
      setPermissions({});
      return;
    }
    if (role) {
      setName(role.name ?? "");
      setDescription(role.description ?? "");
      setPermissions(rowsToPermissions(role.permissions));
    }
  }, [open, isEdit, role]);

  const invalidateKeys = [ROLES_KEY, ACCESS_KEY, ["admin", "staff"]];

  const create = useServiceMutation(roleService.create, {
    successMessageKey: "admin.roles_page.created",
    invalidateKeys,
  });
  const update = useServiceMutation(roleService.update, {
    successMessageKey: "admin.roles_page.saved",
    invalidateKeys,
  });

  const busy = create.isPending || update.isPending;

  const submit = async () => {
    const payload = {
      name,
      description,
      permissions: permissionsToRows(permissions),
    };
    if (isEdit) await update.mutateAsync({ id: roleId, ...payload });
    else await create.mutateAsync(payload);
    onSaved?.();
    onOpenChange?.(false);
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? t("admin.roles_page.editor_edit") : t("admin.roles_page.editor_new")}
      description={t("admin.roles_page.editor_hint")}
      size="xl"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={() => onOpenChange?.(false)}>
            {t("common.cancel")}
          </Button>
          <Button size="sm" loading={busy} disabled={!name.trim()} onClick={submit}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-[13px] font-medium text-ink">{t("admin.roles_page.role_name")}</span>
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t("admin.roles_page.name_placeholder")}
              maxLength={60}
              disabled={locked}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-[13px] font-medium text-ink">
              {t("admin.roles_page.role_description")}
            </span>
            <Input
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder={t("admin.roles_page.description_placeholder")}
              maxLength={300}
            />
          </label>
        </div>

        {locked ? (
          <p className="rounded-field border border-warning/30 bg-warning/10 px-3 py-2 text-[13px] text-warning">
            {t("admin.roles_page.super_admin_locked")}
          </p>
        ) : null}

        {isEdit && query.isPending ? (
          <Skeleton className="h-64 w-full" />
        ) : (
          <PermissionMatrix
            value={permissions}
            onChange={setPermissions}
            readOnly={Boolean(locked)}
          />
        )}
      </div>
    </Modal>
  );
}

export default RoleEditorModal;