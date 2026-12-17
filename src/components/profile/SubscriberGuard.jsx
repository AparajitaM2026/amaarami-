import { useEffect } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/AuthContext";
import { useActiveProfile } from "@/components/profile/ActiveProfileContext";
import { SessionErrorScreen } from "@/components/profile/SessionErrorScreen";
import { FREE_ACCESS } from "@/config/access";
import { useMySubscription } from "@/hooks/useBilling";
import { resetDeviceSession } from "@/lib/deviceSession";

/** Pages a visitor may open without signing in. */
const PUBLIC_PATHS = [
  "/",
  "/movies",
  "/series",
  "/new",
  "/search",
  "/live",
  "/shorts",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/help",
  "/about",
  "/contact",
  "/plans",
];

function needsAuth(pathname) {
  return (
    pathname === "/my-list" ||
    pathname === "/profiles" ||
    pathname.startsWith("/profiles/") ||
    pathname.startsWith("/account") ||
    (!FREE_ACCESS && pathname.startsWith("/watch/")) ||
    pathname.startsWith("/checkout/")
  );
}

function isPublic(pathname) {
  return (
    PUBLIC_PATHS.includes(pathname) ||
    pathname.startsWith("/title/") ||
    pathname.startsWith("/help/") ||
    pathname.startsWith("/legal/")
  );
}

function needsChosenProfile(pathname) {
  return (
    pathname.startsWith("/watch/") ||
    pathname === "/my-list"
  );
}

function blockedForKids(pathname) {
  return pathname === "/profiles/manage" || pathname.startsWith("/account");
}

/** Pages that need an entitled subscription. Account, Profiles, Help, Legal and
 *  /plans stay open so a visitor can choose a plan. */
function needsSubscription(pathname) {
  return !FREE_ACCESS && (pathname.startsWith("/watch/") || pathname === "/my-list");
}

/**
 * Subscriber route guard: sign-in needed everywhere except the public pages;
 * a chosen profile before watching; kids profiles cannot reach account or
 * profile-management screens.
 */
export function SubscriberGuard({ children }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, isLoadingAuth, logout } = useAuth();
  const { activeProfile, isLoading, error, retry } = useActiveProfile();
  const subscription = useMySubscription();
  const entitlement = subscription.data?.entitlement;

  useEffect(() => {
    if (isLoadingAuth) return;
    if (!isAuthenticated) {
      if (needsAuth(pathname)) navigate({ to: "/signup", search: { returnTo: pathname }, reloadDocument: true });
      return;
    }
    if (isLoading) return;
    if (activeProfile?.is_kids && blockedForKids(pathname)) {
      navigate({ to: "/" });
      return;
    }
    if (!activeProfile && needsChosenProfile(pathname)) navigate({ to: "/profiles", search: { next: pathname } });

    // No entitled subscription: watching is closed until a plan is chosen.
    if (entitlement && !entitlement.is_entitled && needsSubscription(pathname)) {
      navigate({ to: "/plans", search: { reason: "subscription_required" } });
    }
  }, [
    activeProfile,
    entitlement,
    isAuthenticated,
    isLoading,
    isLoadingAuth,
    navigate,
    pathname,
  ]);

  // A session that could not be set up never redirects: it shows the reason,
  // with Retry and Sign out.
  if (isAuthenticated && error) {
    return (
      <SessionErrorScreen
        error={error}
        onRetry={retry}
        onSignOut={() => {
          resetDeviceSession();
          logout();
        }}
      />
    );
  }

  return children;
}

export default SubscriberGuard;