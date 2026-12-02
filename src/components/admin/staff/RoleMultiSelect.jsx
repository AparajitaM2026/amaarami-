import { Checkbox } from "@/components/ui/DsFields";
import { t } from "@/i18n";

/** Checkbox list of the roles a person can hold. */
export function RoleMultiSelect({ roles = [], value = [], onChange, disabled = false }) {
  const toggle = (roleId) => {
    onChange?.(
      value.includes(roleId) ? value.filter((id) => id !== roleId) : [...value, roleId],
    );
  };

  if (!roles.length) {
    return <p className="text-sm text-ink-muted">{t("admin.roles_page.empty_message")}</p>;
  }

  return (
    <ul className="max-h-64 space-y-1 overflow-y-auto rounded-field border border-line p-2">
      {roles.map((role) => (
        <li key={role.id}>
          <Checkbox
            checked={value.includes(role.id)}
            onCheckedChange={() => toggle(role.id)}
            disabled={disabled}
            label={role.name}
          />
        </li>
      ))}
    </ul>
  );
}

export default RoleMultiSelect;