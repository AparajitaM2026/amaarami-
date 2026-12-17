import { Link, useLocation } from "@tanstack/react-router";
import { ChevronRight, Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { EnvironmentPill } from "@/components/admin/EnvironmentPill";
import { ViewAsMenu } from "@/components/admin/ViewAsMenu";
import { CountrySwitcher } from "@/components/dev/CountrySwitcher";
import { accessService } from "@/services/accessService";
import { IconButton } from "@/components/ui/DsButton";
import { FREE_ACCESS } from "@/config/access";
import { findNavItem } from "@/config/adminNav";
import { useAccess } from "@/hooks/useAccess";
import { useAuth } from "@/lib/AuthContext";
import { t } from "@/i18n";

function Breadcrumb() {
  const { pathname } = useLocation();
  const item = findNavItem(pathname);

  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex items-center gap-1.5 text-sm text-ink-subtle">
        <li className="shrink-0">
          <Link to="/admin" className="transition-colors duration-150 hover:text-ink">
            {t("admin.admin_home")}
          </Link>
        </li>
        {item && item.group !== "overview" ? (
          <>
            <li aria-hidden="true" className="flex items-center">
              <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
            </li>
            <li className="shrink-0">{t(item.groupLabelKey)}</li>
          </>
        ) : null}
        {item ? (
          <>
            <li aria-hidden="true" className="flex items-center">
              <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
            </li>
            <li className="truncate text-ink" aria-current="page">
              {t(item.labelKey)}
            </li>
          </>
        ) : null}
      </ol>
    </nav>
  );
}

/** Admin top bar: menu (small screens), breadcrumb, environment, user, sign out. */
export function AdminTopbar({ collapsed = false, onToggleCollapse, onOpenMenu }) {
  const { user, logout } = useAuth();
  const access = useAccess();
  const userName = user?.full_name || user?.email || "";

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-line bg-background/95 px-4 backdrop-blur md:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <IconButton
          label={t("common.open_menu")}
          size="sm"
          onClick={onOpenMenu}
          className="md:hidden"
        >
          <Menu className="h-[18px] w-[18px]" aria-hidden="true" />
        </IconButton>
        <IconButton
          label={collapsed ? t("common.expand_sidebar") : t("common.collapse_sidebar")}
          size="sm"
          onClick={onToggleCollapse}
          className="hidden md:inline-flex"
        >
          {collapsed ? (
            <PanelLeftOpen className="h-[18px] w-[18px]" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="h-[18px] w-[18px]" aria-hidden="true" />
          )}
        </IconButton>
        <Breadcrumb />
      </div>

      <div className="flex shrink-0 items-center gap-3">
        {FREE_ACCESS ? null : (
          <>
            <ViewAsMenu />
            <CountrySwitcher />
          </>
        )}
        <EnvironmentPill />
        <div className="hidden min-w-0 text-end md:block">
          <p className="truncate text-sm text-ink">{userName}</p>
          <p className="truncate text-[12px] text-ink-subtle">
            {access.roles.length ? access.roles.join(" · ") : t("admin.access.no_roles")}
          </p>
        </div>
        <button
          type="button"
          className="text-sm text-ink-muted transition-colors duration-150 hover:text-ink"
          onClick={async () => {
            // Signing out never leaves a role-test override behind on the account.
            if (access.viewAs) await accessService.setViewAs("").catch(() => {});
            logout();
          }}
        >
          {t("admin.sign_out")}
        </button>
      </div>
    </header>
  );
}

export default AdminTopbar;