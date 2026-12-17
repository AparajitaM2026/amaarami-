import { Outlet, useRouterState } from "@tanstack/react-router";
import { MobileTabBar } from "@/components/layout/MobileTabBar";
import { SubscriberFooter } from "@/components/layout/SubscriberFooter";
import { SubscriberHeader } from "@/components/layout/SubscriberHeader";
import { SubscriberGuard } from "@/components/profile/SubscriberGuard";
import { PaymentFailedBanner } from "@/components/subscriber/PaymentFailedBanner";
import { FREE_ACCESS } from "@/config/access";
import { usePwa } from "@/components/pwa/PwaProvider";
import { t } from "@/i18n";

/** Chrome shared by every subscriber-facing page. */
export function SubscriberLayout({ children }) {
  const { isOffline } = usePwa();
  const routerState = useRouterState();
  const isWatchPage = routerState.location.pathname.startsWith("/watch");
  const isShortsPlayer = routerState.location.pathname.startsWith("/shorts/") && routerState.location.pathname !== "/shorts" && routerState.location.pathname !== "/shorts/";

  // On full-screen video player routes (/watch/* and /shorts/:id), hide the site navigation header and footer
  if (isWatchPage || isShortsPlayer) {
    return (
      <div className="min-h-screen bg-black">
        <SubscriberGuard>
          <main id="main" className="h-screen w-screen overflow-hidden">
            {children ?? <Outlet />}
          </main>
        </SubscriberGuard>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-field focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-brand-on"
      >
        {t("common.skip_to_content")}
      </a>

      <SubscriberHeader />

      {isOffline ? (
        <div
          role="status"
          className="fixed inset-x-0 top-14 z-30 border-b border-warning/30 bg-warning/15 px-4 py-1.5 text-center text-[12px] text-warning sm:top-16"
        >
          {t("offline.banner")}
        </div>
      ) : null}

      <SubscriberGuard>
        {FREE_ACCESS ? null : <PaymentFailedBanner />}
        <main id="main" className="flex-1 pb-20 sm:pb-0">{children ?? <Outlet />}</main>
      </SubscriberGuard>

      <SubscriberFooter />
      <MobileTabBar />
    </div>
  );
}

export default SubscriberLayout;
