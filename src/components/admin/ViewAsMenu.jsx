import { useQuery } from "@tanstack/react-query";
import { ROLES_KEY } from "@/hooks/useRoles";
import { useViewAs } from "@/hooks/useViewAs";
import { roleService } from "@/services/roleService";
import { Select } from "@/components/ui/DsFields";
import { t } from "@/i18n";

/**
 * The Super Admin's dev-only role switcher: works the admin as any staff role,
 * which is how a role is tested before the app goes live.
 */
export function ViewAsMenu({ className }) {
  const { available, viewAsId, setViewAs, busy } = useViewAs();
  // Only a Super Admin may list roles, so nobody else asks for them.
  const roles = useQuery({
    queryKey: ROLES_KEY,
    queryFn: () => roleService.list(),
    enabled: available,
    retry: false,
  });
  if (!available) return null;

  const options = [
    { value: "", label: t("admin.view_as.real_access") },
    ...(roles.data?.items ?? [])
      .filter((role) => role.name !== "Super Admin")
      .map((role) => ({ value: role.id, label: role.name })),
  ];

  return (
    <Select
      value={viewAsId}
      onValueChange={(next) => setViewAs(next)}
      options={options}
      disabled={busy}
      className={
        className ??
        "hidden h-9 w-[190px] border-dev/40 bg-dev/10 text-[13px] text-dev sm:flex"
      }
    />
  );
}

export default ViewAsMenu;