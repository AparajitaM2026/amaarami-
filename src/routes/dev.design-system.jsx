import { createFileRoute } from "@tanstack/react-router";
import { DesignSystemPage } from "@/pages/dev/DesignSystemPage";
import { DevOnly } from "@/components/dev/DevOnly";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/dev/design-system")({
  head: () => pageMeta(t("ds.title"), t("ds.subtitle")),
  component: () => (
    <DevOnly>
      <DesignSystemPage />
    </DevOnly>
  ),
});