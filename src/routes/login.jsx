import { createFileRoute } from "@tanstack/react-router";
import { LoginPage } from "@/components/auth/LoginPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/login")({
  // The auth pages read the session and browser storage after hydration.
  ssr: false,
  validateSearch: (search) => {
    const next = {};
    if (typeof search.returnTo === "string") next.returnTo = search.returnTo;
    if (typeof search.token === "string") next.token = search.token;
    return next;
  },
  head: () => pageMeta(t("auth.login.title")),
  component: LoginPage,
});