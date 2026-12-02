import { Link, useNavigate } from "@tanstack/react-router";
import { Download, Search } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/DsBadge";
import { IconButton } from "@/components/ui/DsButton";
import { AvatarArt } from "@/components/profiles/AvatarArt";
import { NotificationBell } from "@/components/subscriber/NotificationBell";
import { CountrySwitcher } from "@/components/dev/CountrySwitcher";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { usePwa } from "@/components/pwa/PwaProvider";
import { useActiveProfile } from "@/components/profile/ActiveProfileContext";
import { brand } from "@/config/brand";
import { useAccess } from "@/hooks/useAccess";
import { useAuth } from "@/lib/AuthContext";
import { useScrolled } from "@/hooks/useScrolled";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

const NAV_LINKS = [
  { to: "/", labelKey: "nav.home", exact: true },
  { to: "/movies", labelKey: "nav.movies" },
  { to: "/shorts", labelKey: "nav.shorts" },
  { to: "/new", labelKey: "nav.new_popular" },
  { to: "/my-list", labelKey: "nav.my_list", requiresAuth: true },
];

// The active link keeps its weight (no layout shift) and grows a gold underline.
const linkClass =
  "relative py-1.5 text-[14px] font-medium text-ink-muted transition-colors duration-150 ease-out hover:text-ink after:absolute after:inset-x-0 after:-bottom-0.5 after:h-[2px] after:origin-center after:scale-x-0 after:rounded-full after:bg-brand after:transition-transform after:duration-250 after:ease-out";
const activeClass = "text-ink after:scale-x-100";

function VisitorActions() {
  return (
    <div className="flex items-center gap-2">
      <Link
        to="/login"
        className="hidden rounded-field px-3 py-2 text-sm font-medium text-ink transition-colors duration-150 hover:bg-white/10 sm:inline-flex"
      >
        {t("common.sign_in")}
      </Link>
      <Link
        to="/signup"
        className="inline-flex h-9 items-center whitespace-nowrap rounded-full bg-brand px-3 text-[13px] font-semibold text-brand-on shadow-[0_6px_20px_-8px_rgba(245,180,0,0.7)] transition-colors duration-150 hover:bg-brand-hover sm:px-4 sm:text-sm"
      >
        {t("landing.get_started")}
      </Link>
    </div>
  );
}

export function SubscriberHeader() {
  const scrolled = useScrolled(40);
  const access = useAccess();
  const navigate = useNavigate();
  const { isAuthenticated, isLoadingAuth, logout } = useAuth();
  const { activeProfile, profiles, setActiveProfile } = useActiveProfile();
  const { canInstall, install } = usePwa();
  const isKids = Boolean(activeProfile?.is_kids);
  const signedIn = !isLoadingAuth && isAuthenticated;

  const choose = (profile) => {
    setActiveProfile(profile);
    if (profile.pin_set) navigate({ to: "/profiles" });
    else navigate({ to: "/" });
  };

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-40 border-b transition-[background-color,border-color,box-shadow] duration-250 ease-out",
        scrolled
          ? "glass border-white/[0.06] shadow-[0_8px_32px_-12px_rgba(0,0,0,0.7)]"
          : "border-transparent bg-gradient-to-b from-background/85 via-background/40 to-transparent",
      )}
    >
      <div className="page-x flex h-14 items-center justify-between gap-2 sm:h-16 sm:gap-4">
        <div className="flex min-w-0 items-center gap-6 lg:gap-8">
          <Link
            to="/"
            aria-label={brand.app_name}
            className="group/logo flex shrink-0 items-center gap-1.5 font-display text-[12.5px] font-extrabold uppercase tracking-[0.16em] text-ink sm:gap-2 sm:text-[14px] sm:tracking-[0.24em]"
          >
            <span
              aria-hidden="true"
              className="h-5 w-1.5 rounded-full bg-brand shadow-[0_0_14px_rgba(245,180,0,0.6)] transition-transform duration-250 ease-out group-hover/logo:scale-y-125"
            />
            {brand.wordmark}
          </Link>

          {!isKids && !isLoadingAuth ? (
            <nav aria-label="Primary" className="hidden items-center gap-5 sm:flex md:gap-7">
              {NAV_LINKS.filter((link) => signedIn || !link.requiresAuth).map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  activeOptions={{ exact: link.exact }}
                  className={linkClass}
                  activeProps={{ className: `${linkClass} ${activeClass}` }}
                >
                  {t(link.labelKey)}
                </Link>
              ))}
            </nav>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5">
          <LanguageSwitcher className="me-0.5 px-2 sm:me-2 sm:px-2.5 [&>span]:hidden sm:[&>span]:inline" />
          <CountrySwitcher className="me-0.5 sm:me-2" />

          {!signedIn ? (
            <VisitorActions />
          ) : (
            <>
              {isKids ? <Badge variant="info" className="me-1">{t("profiles.kids_badge")}</Badge> : null}
              <Link
                to="/search"
                aria-label={t("nav.search")}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink transition-colors duration-150 hover:bg-white/10"
                activeProps={{ className: "bg-white/10 text-brand" }}
              >
                <Search className="h-[18px] w-[18px]" aria-hidden="true" />
              </Link>

              <div className="hidden items-center gap-1 sm:flex">
                <NotificationBell />

                <DropdownMenu>
                  <DropdownMenuTrigger
                    aria-label={t("common.profile")}
                    className="ms-1 block h-8 w-8 overflow-hidden rounded-full bg-surface-elevated ring-2 ring-white/15 transition-shadow duration-150 hover:ring-brand/70 data-[state=open]:ring-brand"
                  >
                    <AvatarArt
                      url={activeProfile?.avatar_url}
                      name={activeProfile?.name ?? t("common.profile")}
                      className="text-[13px] uppercase"
                    />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-60 rounded-modal border-white/10 bg-[#1e1e27]/95 p-1.5 text-ink shadow-[0_24px_60px_-12px_rgba(0,0,0,0.8)] backdrop-blur-xl">
                    <DropdownMenuLabel className="text-[12px] font-medium uppercase tracking-[0.08em] text-ink-subtle">
                      {activeProfile?.name ?? t("common.switch_profile")}
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator className="bg-line" />
                    {(profiles ?? [])
                      .filter((profile) => profile.id !== activeProfile?.id)
                      .map((profile) => (
                        <DropdownMenuItem key={profile.id} className="text-sm focus:bg-white/10" onClick={() => choose(profile)}>
                          <span className="me-2 block h-6 w-6 shrink-0 overflow-hidden rounded-full bg-surface">
                            <AvatarArt url={profile.avatar_url} name={profile.name} className="text-[11px] uppercase" />
                          </span>
                          {profile.name}
                        </DropdownMenuItem>
                      ))}
                    <DropdownMenuItem asChild className="text-sm focus:bg-white/10">
                      <Link to="/profiles">{t("profiles.who_is_watching")}</Link>
                    </DropdownMenuItem>
                    {!isKids ? (
                      <>
                        <DropdownMenuSeparator className="bg-line" />
                        <DropdownMenuItem asChild className="text-sm focus:bg-white/10">
                          <Link to="/profiles/manage">{t("profiles.manage")}</Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild className="text-sm focus:bg-white/10">
                          <Link to="/account">{t("common.account")}</Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild className="text-sm focus:bg-white/10">
                          <Link to="/account/support">{t("account.tabs.support")}</Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild className="text-sm focus:bg-white/10">
                          <Link to="/account/notifications">{t("account.tabs.notifications")}</Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild className="text-sm focus:bg-white/10">
                          <Link to="/account/requests">{t("account.tabs.requests")}</Link>
                        </DropdownMenuItem>
                      </>
                    ) : null}
                    <DropdownMenuItem asChild className="text-sm focus:bg-white/10">
                      <Link to="/help">{t("common.help")}</Link>
                    </DropdownMenuItem>
                    {access.isStaff && !isKids ? (
                      <DropdownMenuItem asChild className="text-sm focus:bg-white/10">
                        <Link to="/admin">{t("admin.admin_home")}</Link>
                      </DropdownMenuItem>
                    ) : null}
                    {canInstall ? (
                      <DropdownMenuItem className="text-sm focus:bg-white/10" onClick={() => install()}>
                        <Download className="me-2 h-4 w-4" aria-hidden="true" />
                        {t("pwa.install")}
                      </DropdownMenuItem>
                    ) : null}
                    <DropdownMenuSeparator className="bg-line" />
                    <DropdownMenuItem className="text-sm focus:bg-white/10" onClick={() => logout()}>
                      {t("common.sign_out")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export default SubscriberHeader;