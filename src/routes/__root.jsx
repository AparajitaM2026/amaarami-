import { HeadContent, Outlet, Scripts, createRootRoute, useRouterState } from "@tanstack/react-router";
import { DefaultCatchBoundary } from "@/components/DefaultCatchBoundary";
import { NotFound } from "@/components/NotFound";
import { AppToastProvider } from "@/components/ui/ToastProvider";
import { AuthProvider } from "@/lib/AuthContext";
import { ActiveProfileProvider } from "@/components/profile/ActiveProfileContext";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { PwaProvider } from "@/components/pwa/PwaProvider";
import { ADSENSE_CLIENT, ADS_LOADER } from "@/config/ads";
import { brand } from "@/config/brand";
import { getDirection, getLanguage } from "@/i18n";
import { Base44Scripts } from "base44:document";
import appCss from "@/index.css?url";
import faviconPng from "@/assets/brand/favicon-64.png?url";
import appleTouchIcon from "@/assets/brand/apple-touch-icon.png?url";
import { AppSplash } from "@/components/layout/AppSplash";

const fontLinks = [
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Sora:wght@600;700&display=swap",
  },
];

export const Route = createRootRoute({
  // Per-page <title>/meta come from each route's head(); this is the shared base.
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: brand.app_name },
      {
        name: "description",
        content: "Free Bengali films, web series, shorts and live TV.",
      },
      { name: "theme-color", content: "#0B0B0F" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: brand.app_name },
      { name: "google-adsense-account", content: ADSENSE_CLIENT },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: appleTouchIcon },
      { rel: "icon", href: faviconPng, type: "image/png", sizes: "64x64" },
      { rel: "icon", href: "/icons/icon.svg", type: "image/svg+xml" },
      ...fontLinks,
    ],
  }),
  errorComponent: DefaultCatchBoundary,
  notFoundComponent: () => <NotFound />,
  shellComponent: RootDocument,
  component: RootComponent,
});

function RootComponent() {
  return (
    <AuthProvider>
      <ActiveProfileProvider>
        <LanguageProvider>
          <AppToastProvider>
            <PwaProvider>
              <Outlet />
            </PwaProvider>
          </AppToastProvider>
        </LanguageProvider>
      </ActiveProfileProvider>
    </AuthProvider>
  );
}

// The document. There is no index.html: the server renders <html> from here.
function RootDocument({ children }) {
  // AdSense loads on the live build only, and never for a page opened in the admin area.
  const isAdmin = useRouterState({ select: (state) => state.location.pathname.startsWith("/admin") });
  const loadAds = import.meta.env.PROD && !isAdmin;
  return (
    <html lang={getLanguage()} dir={getDirection()}>
      <head>
        <HeadContent />
        {loadAds ? (
          <script dangerouslySetInnerHTML={{ __html: ADS_LOADER }} />
        ) : null}
      </head>
      {/* data-react-root: the builder's preview bridge looks for #root and falls back to this. */}
      <body data-react-root="true">
        <AppSplash />
        {children}
        <Base44Scripts />
        <Scripts />
      </body>
    </html>
  );
}