import { createFileRoute } from "@tanstack/react-router";
import { PermissionProbePage } from "@/pages/dev/PermissionProbePage";
import { DevOnly } from "@/components/dev/DevOnly";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/dev/permission-probe")({
  head: () => pageMeta(t("admin.probe.title"), t("admin.probe.subtitle")),
  component: () => (
    <DevOnly>
      <PermissionProbePage />
    </DevOnly>
  ),
});