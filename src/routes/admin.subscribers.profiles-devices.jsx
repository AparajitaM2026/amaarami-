import { createFileRoute } from "@tanstack/react-router";
import { ProfilesDevicesPage } from "@/pages/admin/ProfilesDevicesPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/subscribers/profiles-devices")({
  head: () => pageMeta(t("admin.nav.profiles_devices")),
  component: ProfilesDevicesPage,
});