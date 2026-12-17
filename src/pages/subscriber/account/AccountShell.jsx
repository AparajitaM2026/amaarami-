import { Link, Outlet } from "@tanstack/react-router";
import { PageHeader } from "@/components/ui/PageHeader";
import { FREE_ACCESS } from "@/config/access";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/** Subscriber links, each with its own URL. */
export const ACCOUNT_TABS = [
  { to: "/account", labelKey: "account.tabs.overview" },
  ...(FREE_ACCESS ? [] : [{ to: "/account/billing", labelKey: "account.tabs.billing" }]),
  { to: "/account/devices", labelKey: "account.tabs.devices" },
  { to: "/account/support", labelKey: "account.tabs.support" },
  { to: "/account/notifications", labelKey: "account.tabs.notifications" },
  { to: "/account/requests", labelKey: "account.tabs.requests" },
  { to: "/account/history", labelKey: "account.tabs.history" },
  { to: "/account/privacy", labelKey: "account.tabs.privacy" },
];

const tabClass =
  "inline-flex h-9 items-center rounded-field px-3 text-sm text-ink-muted transition-colors duration-150 hover:text-ink";

/** /account shell: title, the tabs and the panel below. */
export function AccountShell() {
  return (
    <div className="page-x page-top mx-auto w-full max-w-content pb-16">
      <div className="print:hidden">
        <PageHeader title={t("pages.account.title")} subtitle={t("pages.account.subtitle")} />
      </div>

      <nav aria-label={t("pages.account.title")} className="mt-5 flex flex-wrap gap-1 border-b border-line pb-3 print:hidden">
        {ACCOUNT_TABS.map((tab) => (
          <Link
            key={tab.to}
            to={tab.to}
            activeOptions={{ exact: tab.to === "/account" }}
            className={tabClass}
            activeProps={{ className: cn(tabClass, "bg-surface-elevated font-medium text-ink") }}
          >
            {t(tab.labelKey)}
          </Link>
        ))}
      </nav>

      <div className="mt-6">
        <Outlet />
      </div>
    </div>
  );
}

export default AccountShell;