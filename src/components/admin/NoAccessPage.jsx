import { ShieldAlert } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/DsButton";
import { t } from "@/i18n";

/** Full-page 403 for a signed-in user who is not staff at all. */
export function NoAccessPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="w-full max-w-md rounded-modal border border-line bg-surface p-8 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-danger/15 text-danger">
          <ShieldAlert className="h-5 w-5" aria-hidden="true" />
        </span>
        <h1 className="mt-4 font-display text-d4 font-semibold text-ink">
          {t("admin.access.denied_title")}
        </h1>
        <p className="mt-2 text-sm text-ink-muted">{t("admin.access.denied_message")}</p>
        <div className="mt-6">
          <Button asChild variant="secondary" size="sm">
            <Link to="/">{t("common.back_home")}</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

/** The same 403 as a panel, inside the admin chrome. */
export function ModuleForbidden({ module }) {
  return (
    <div className="rounded-card border border-danger/30 bg-danger/5 px-6 py-12 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-danger/15 text-danger">
        <ShieldAlert className="h-5 w-5" aria-hidden="true" />
      </span>
      <h1 className="mt-4 font-display text-d4 font-semibold text-ink">
        {t("admin.access.module_title")}
      </h1>
      <p className="mt-2 text-sm text-ink-muted">
        {t("admin.access.module_message", { module: t(`admin.nav.${module}`) })}
      </p>
    </div>
  );
}

export default NoAccessPage;