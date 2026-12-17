import { Link } from "@tanstack/react-router";
import { Clapperboard, Home, List, Search, Tv, User, Zap } from "lucide-react";
import { t } from "@/i18n";
import { cn } from "@/lib/utils";

const TABS = [
  { to: "/", labelKey: "nav.home", Icon: Home, exact: true },
  { to: "/movies", labelKey: "nav.movies", Icon: Clapperboard },
  { to: "/shorts", labelKey: "nav.shorts", Icon: Zap },
  { to: "/live", labelKey: "nav.live", Icon: Tv },
  { to: "/search", labelKey: "nav.search", Icon: Search },
  { to: "/my-list", labelKey: "nav.my_list", Icon: List },
  { to: "/profiles", labelKey: "nav.profile", Icon: User },
];

const tabClass =
  "group/tab relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 pb-1.5 pt-2 text-[10.5px] font-medium text-ink-subtle transition-colors duration-150 before:absolute before:inset-x-1/4 before:top-0 before:h-[2px] before:scale-x-0 before:rounded-full before:bg-brand before:transition-transform before:duration-250";

/** Fixed bottom tab bar for mobile (< 640px). */
export function MobileTabBar() {
  return (
    <nav
      aria-label="Mobile"
      className="glass fixed inset-x-0 bottom-0 z-40 flex border-t border-white/[0.06] sm:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      {TABS.map(({ to, labelKey, Icon, exact }) => (
        <Link
          key={to}
          to={to}
          activeOptions={{ exact }}
          className={tabClass}
          activeProps={{ className: cn("text-brand before:scale-x-100") }}
        >
          <Icon className="h-5 w-5 transition-transform duration-150 group-active/tab:scale-90" aria-hidden="true" />
          <span className="max-w-full truncate">{t(labelKey)}</span>
        </Link>
      ))}
    </nav>
  );
}

export default MobileTabBar;
