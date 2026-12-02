import { createFileRoute } from "@tanstack/react-router";
import { ResetPasswordPage } from "@/components/auth/ResetPasswordPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/reset-password")({
  // The page reads ?token= from the URL after hydration.
  ssr: false,
  head: () => pageMeta(t("auth.reset.title")),
  component: ResetPasswordPage,
});