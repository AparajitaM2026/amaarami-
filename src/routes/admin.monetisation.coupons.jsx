import { createFileRoute } from "@tanstack/react-router";
import { CouponsAdminPage } from "@/pages/admin/monetisation/CouponsAdminPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/monetisation/coupons")({
  head: () => pageMeta(t("admin.nav.coupons")),
  component: CouponsAdminPage,
});