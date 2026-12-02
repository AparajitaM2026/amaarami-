import { createFileRoute } from "@tanstack/react-router";
import { StaffRolesPage } from "@/pages/admin/StaffRolesPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/system/staff-roles")({
  head: () => pageMeta(t("admin.nav.staff_roles")),
  component: StaffRolesPage,
});