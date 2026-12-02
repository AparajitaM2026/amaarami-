import { createFileRoute } from "@tanstack/react-router";
import { ForgotPasswordPage } from "@/components/auth/ForgotPasswordPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/forgot-password")({
  ssr: false,
  validateSearch: (search) => {
    const next = {};
    if (typeof search.returnTo === "string") next.returnTo = search.returnTo;
    return next;
  },
  head: () => pageMeta(t("auth.forgot.title")),
  component: ForgotPasswordPage,
});