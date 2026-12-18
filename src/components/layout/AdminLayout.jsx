import { useState } from "react";
import { Outlet } from "@tanstack/react-router";
import { AdminSidebar } from "@/components/layout/AdminSidebar";
import { AdminTopbar } from "@/components/layout/AdminTopbar";
import { ViewAsBanner } from "@/components/admin/ViewAsBanner";
import { Drawer } from "@/components/ui/DsDrawer";
import { brand } from "@/config/brand";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/** Admin chrome: collapsible sidebar (drawer below desktop) plus top bar. */
export function AdminLayout({ children }) {
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-field focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-brand-on"
      >
        {t("common.skip_to_content")}
      </a>

      <AdminTopbar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((value) => !value)}
        onOpenMenu={() => setDrawerOpen(true)}
      />

      <ViewAsBanner />

      <div className="flex items-start">
        <aside
          className={cn(
            "sticky top-16 hidden h-[calc(100vh-4rem)] shrink-0 border-e border-line bg-surface/40 transition-[width] duration-250 ease-out md:block",
            collapsed ? "w-[72px]" : "w-64",
          )}
        >
          <AdminSidebar collapsed={collapsed} className="h-full" />
        </aside>

        <main id="main" className="min-w-0 flex-1">
          <div className="mx-auto w-full max-w-content px-4 py-6 md:px-8">
            {children ?? <Outlet />}
          </div>
        </main>
      </div>

      <Drawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        side="start"
        title={brand.wordmark}
        description={t("admin.admin_home")}
        className="w-[280px] p-0"
      >
        <AdminSidebar onNavigate={() => setDrawerOpen(false)} />
      </Drawer>
    </div>
  );
}

export default AdminLayout;