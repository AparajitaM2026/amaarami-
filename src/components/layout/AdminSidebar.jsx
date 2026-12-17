import { Link } from "@tanstack/react-router";
import { ADMIN_NAV, DEV_NAV } from "@/config/adminNav";
import { FREE_ACCESS } from "@/config/access";
import { useAccess } from "@/hooks/useAccess";
import { useEnvironment } from "@/hooks/useEnvironment";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

const itemBase =
  "group flex items-center gap-3 rounded-field px-2.5 py-2 text-sm text-ink-muted transition-colors duration-150 ease-out hover:bg-white/5 hover:text-ink";
const itemActive = "bg-white/[0.07] text-ink";

/**
 * Sidebar list of admin sections. Only items the user can view are rendered,
 * and a group with nothing visible disappears. Keys are stable (`data-nav-key`).
 */
export function AdminSidebar({ collapsed = false, onNavigate, className }) {
  const access = useAccess();
  const { isProduction } = useEnvironment();

  const sections = ADMIN_NAV.map((section) => ({
    ...section,
    items: section.items.filter((item) => access.can(item.key, "view")),
  })).filter((section) => section.items.length > 0);

  // Developer tools: the real Super Admin only, and never while viewing as
  // another role.
  const canSeeDevTools = !FREE_ACCESS && !isProduction && access.isSuperAdmin && !access.viewAs;

  if (canSeeDevTools) {
    sections.push({
      group: "developer",
      labelKey: "admin.groups.developer",
      items: DEV_NAV,
    });
  }

  return (
    <nav
      aria-label="Admin"
      className={cn("flex flex-col gap-5 overflow-y-auto py-4", collapsed ? "px-2" : "px-3", className)}
    >
      {sections.map((section) => (
        <div key={section.group}>
          {collapsed ? (
            <div className="mx-auto mb-2 h-px w-6 bg-line" aria-hidden="true" />
          ) : (
            <p className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-subtle">
              {t(section.labelKey)}
            </p>
          )}
          <ul className="flex flex-col gap-0.5">
            {section.items.map((item) => {
              const Icon = item.Icon;
              return (
                <li key={item.key}>
                  <Link
                    to={item.path}
                    data-nav-key={item.key}
                    title={collapsed ? item.label || t(item.labelKey) : undefined}
                    onClick={onNavigate}
                    activeOptions={{ exact: item.path === "/admin" }}
                    className={cn(itemBase, collapsed && "justify-center px-0")}
                    activeProps={{ className: cn(itemBase, itemActive, collapsed && "justify-center px-0") }}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {collapsed ? null : <span className="truncate">{item.label || t(item.labelKey)}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export default AdminSidebar;