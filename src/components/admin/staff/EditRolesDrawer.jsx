import { useEffect, useState } from "react";
import { Button } from "@/components/ui/DsButton";
import { Drawer } from "@/components/ui/DsDrawer";
import { RoleMultiSelect } from "@/components/admin/staff/RoleMultiSelect";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { ACCESS_KEY } from "@/hooks/useAccess";
import { ROLES_KEY } from "@/hooks/useRoles";
import { STAFF_KEY } from "@/hooks/useStaff";
import { staffService } from "@/services/staffService";
import { t } from "@/i18n";

/** Replace one person's role set. */
export function EditRolesDrawer({ staff, open, onOpenChange, roles = [] }) {
  const [roleIds, setRoleIds] = useState([]);

  useEffect(() => {
    if (open && staff) setRoleIds((staff.roles ?? []).map((role) => role.id));
  }, [open, staff]);

  const save = useServiceMutation(staffService.assignRoles, {
    successMessageKey: "admin.staff_page.roles_saved",
    invalidateKeys: [STAFF_KEY, ROLES_KEY, ACCESS_KEY],
  });

  const submit = async () => {
    await save.mutateAsync({ user_id: staff.user_id, staff_role_ids: roleIds });
    onOpenChange?.(false);
  };

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={t("admin.staff_page.edit_roles_title", {
        name: staff?.full_name || staff?.email || "",
      })}
      description={t("admin.roles_page.editor_hint")}
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={() => onOpenChange?.(false)}>
            {t("common.cancel")}
          </Button>
          <Button size="sm" loading={save.isPending} onClick={submit}>
            {t("admin.staff_page.save_roles")}
          </Button>
        </>
      }
    >
      <RoleMultiSelect roles={roles} value={roleIds} onChange={setRoleIds} />
    </Drawer>
  );
}

export default EditRolesDrawer;