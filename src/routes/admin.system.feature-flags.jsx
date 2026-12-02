import { createFileRoute } from "@tanstack/react-router";
import { FeatureFlagsPage } from "@/pages/admin/FeatureFlagsPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/system/feature-flags")({
  head: () => pageMeta(t("admin.nav.feature_flags")),
  component: FeatureFlagsPage,
});