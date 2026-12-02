import { useState } from "react";
import { Button } from "@/components/ui/DsButton";
import { Input } from "@/components/ui/DsFields";
import { Modal } from "@/components/ui/DsModal";
import { RoleMultiSelect } from "@/components/admin/staff/RoleMultiSelect";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { ACCESS_KEY } from "@/hooks/useAccess";
import { ROLES_KEY } from "@/hooks/useRoles";
import { STAFF_KEY } from "@/hooks/useStaff";
import { staffService } from "@/services/staffService";
import { t } from "@/i18n";

/** Adds an existing account to the team: the email must already be a user. */
export function AddStaffModal({ open, onOpenChange, roles = [] }) {
  const [email, setEmail] = useState("");
  const [roleIds, setRoleIds] = useState([]);

  const save = useServiceMutation(staffService.assignRoles, {
    successMessageKey: "admin.staff_page.roles_saved",
    invalidateKeys: [STAFF_KEY, ROLES_KEY, ACCESS_KEY],
  });

  const close = () => {
    setEmail("");
    setRoleIds([]);
    onOpenChange?.(false);
  };

  const submit = async () => {
    await save.mutateAsync({ email, staff_role_ids: roleIds });
    close();
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next) => (next ? onOpenChange?.(true) : close())}
      title={t("admin.staff_page.add_title")}
      description={t("admin.staff_page.add_hint")}
      size="md"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={close}>
            {t("common.cancel")}
          </Button>
          <Button size="sm" loading={save.isPending} disabled={!email.trim()} onClick={submit}>
            {t("admin.staff_page.add")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <label className="block space-y-1.5">
          <span className="text-[13px] font-medium text-ink">{t("admin.staff_page.email")}</span>
          <Input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={t("admin.staff_page.email_placeholder")}
          />
        </label>
        <div className="space-y-1.5">
          <span className="text-[13px] font-medium text-ink">{t("admin.staff_page.choose_roles")}</span>
          <RoleMultiSelect roles={roles} value={roleIds} onChange={setRoleIds} />
        </div>
      </div>
    </Modal>
  );
}

export default AddStaffModal;