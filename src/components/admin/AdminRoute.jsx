import { useEffect } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { useActiveProfile } from "@/components/profile/ActiveProfileContext";
import { ModuleForbidden, NoAccessPage } from "@/components/admin/NoAccessPage";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { ErrorState } from "@/components/ui/States";
import { SessionErrorScreen } from "@/components/profile/SessionErrorScreen";
import { resetDeviceSession } from "@/lib/deviceSession";
import { findNavItem } from "@/config/adminNav";
import { useAccess } from "@/hooks/useAccess";
import { useAuth } from "@/lib/AuthContext";
import { t } from "@/i18n";

function GuardSkeleton() {
  return (
    <div className="mx-auto w-full max-w-content space-y-4 p-6">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

/**
 * The gate on every /admin route:
 * - not signed in → sign in, then back to the same URL;
 * - signed in but not staff → full-page 403;
 * - staff without view on the page's module → 403 panel inside the admin chrome.
 */
export function AdminRoute() {
  const { isAuthenticated, isLoadingAuth, navigateToLogin, logout } = useAuth();
  const access = useAccess();
  const {
    activeProfile,
    isLoading: isLoadingProfile,
    error: sessionError,
    retry: retrySession,
  } = useActiveProfile();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const page = findNavItem(pathname);
  const isHidden = !page && pathname.replace(/\/$/, "") !== "/admin";
  const module = page?.key ?? "dashboard";
  const isKids = Boolean(activeProfile?.is_kids);

  useEffect(() => {
    if (!isLoadingAuth && !isAuthenticated) navigateToLogin();
  }, [isLoadingAuth, isAuthenticated, navigateToLogin]);

  // A kids profile never reaches the admin area.
  useEffect(() => {
    if (isKids) navigate({ to: "/", replace: true });
  }, [isKids, navigate]);

  useEffect(() => {
    if (isHidden) navigate({ to: "/admin", replace: true });
  }, [isHidden, navigate]);

  if (isHidden || isLoadingAuth || isLoadingProfile || !isAuthenticated || access.isLoading) {
    return <GuardSkeleton />;
  }

  if (isKids) return null;

  if (isAuthenticated && sessionError) {
    return (
      <AdminLayout>
        <SessionErrorScreen
          error={sessionError}
          onRetry={retrySession}
          onSignOut={() => {
            resetDeviceSession();
            logout();
          }}
        />
      </AdminLayout>
    );
  }

  if (access.isError) {
    return (
      <AdminLayout>
        <ErrorState
          title={t("admin.access.error_title")}
          message={access.error?.message || t("admin.access.error_message")}
          onRetry={() => access.refetch()}
        />
      </AdminLayout>
    );
  }

  if (!access.isStaff || !access.isSuperAdmin) return <NoAccessPage />;
  if (!access.can(module, "view")) {
    return (
      <AdminLayout>
        <ModuleForbidden module={module} />
      </AdminLayout>
    );
  }

  return <AdminLayout />;
}

export default AdminRoute;