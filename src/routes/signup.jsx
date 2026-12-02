import { createFileRoute } from "@tanstack/react-router";
import { RegisterPage } from "@/components/auth/RegisterPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/signup")({
  // The auth pages read the session and browser storage after hydration.
  ssr: false,
  validateSearch: (search) => {
    const next = {};
    if (typeof search.email === "string") next.email = search.email;
    if (typeof search.returnTo === "string") next.returnTo = search.returnTo;
    if (typeof search.token === "string") next.token = search.token;
    return next;
  },
  head: () => pageMeta(t("auth.signup.title")),
  component: SignupRoute,
});

function SignupRoute() {
  const { email } = Route.useSearch();
  return <RegisterPage initialEmail={email ?? ""} />;
}