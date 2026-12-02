import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Modal } from "@/components/ui/DsModal";
import { Button } from "@/components/ui/DsButton";
import { useToast } from "@/components/ui/use-toast";
import { brand } from "@/config/brand";
import { t } from "@/i18n";

/**
 * Installable web app plumbing: the service worker, the install prompt, the
 * offline flag and the "new version" notice.
 *
 * The service worker caches the app shell only — never an API response, an
 * authenticated page, a video segment or a signed URL (see /sw.js).
 */
const PwaContext = createContext(null);

function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches === true ||
    window.navigator.standalone === true
  );
}

function isIosSafari() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  return ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
}

export function PwaProvider({ children }) {
  const { toast } = useToast();
  const [installEvent, setInstallEvent] = useState(null);
  const [installed, setInstalled] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [updateReady, setUpdateReady] = useState(false);
  const [iosHelp, setIosHelp] = useState(false);
  const waiting = useRef(null);

  useEffect(() => {
    setInstalled(isStandalone());
    if (typeof navigator !== "undefined") setIsOffline(!navigator.onLine);
  }, []);

  useEffect(() => {
    const onPrompt = (event) => {
      event.preventDefault();
      setInstallEvent(event);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallEvent(null);
      toast({ title: t("pwa.installed_title"), description: t("pwa.installed_body", { app_name: brand.app_name }) });
    };
    const onOffline = () => setIsOffline(true);
    const onOnline = () => setIsOffline(false);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, [toast]);

  // Service worker: registered for the shell; an updated worker waits until the
  // visitor asks for it, so a playing video is never reloaded underneath them.
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return undefined;
    let cancelled = false;
    const announce = (worker) => {
      waiting.current = worker;
      setUpdateReady(true);
    };
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((registration) => {
        if (cancelled) return;
        if (registration.waiting && navigator.serviceWorker.controller) announce(registration.waiting);
        registration.addEventListener("updatefound", () => {
          const worker = registration.installing;
          if (!worker) return;
          worker.addEventListener("statechange", () => {
            if (worker.state === "installed" && navigator.serviceWorker.controller) announce(worker);
          });
        });
      })
      .catch(() => {
        /* no service worker (private mode, unsupported browser): the app still runs */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const applyUpdate = useCallback(() => {
    if (typeof window === "undefined") return;
    const worker = waiting.current;
    if (!worker) {
      window.location.reload();
      return;
    }
    worker.postMessage({ type: "SKIP_WAITING" });
    worker.addEventListener("statechange", () => {
      if (worker.state === "activated") window.location.reload();
    });
    // A worker that is already past "activating" never fires again.
    window.setTimeout(() => window.location.reload(), 1500);
  }, []);

  const install = useCallback(async () => {
    if (installEvent) {
      installEvent.prompt();
      const choice = await installEvent.userChoice.catch(() => null);
      if (choice?.outcome === "accepted") setInstalled(true);
      setInstallEvent(null);
      return;
    }
    if (isIosSafari()) setIosHelp(true);
  }, [installEvent]);

  const value = useMemo(
    () => ({
      installed,
      isOffline,
      updateReady,
      canInstall: !installed && (Boolean(installEvent) || isIosSafari()),
      install,
      applyUpdate,
      needsIosHelp: isIosSafari(),
    }),
    [applyUpdate, install, installEvent, installed, isOffline, updateReady],
  );

  return (
    <PwaContext.Provider value={value}>
      {children}

      {updateReady ? (
        <div
          role="status"
          className="fixed inset-x-3 bottom-20 z-[60] flex items-center justify-between gap-3 rounded-modal border border-brand/40 bg-surface-elevated px-4 py-3 text-sm text-ink shadow-2xl sm:inset-x-auto sm:bottom-6 sm:end-6 sm:max-w-sm"
        >
          <span>{t("pwa.update_title")}</span>
          <Button size="sm" variant="secondary" onClick={applyUpdate}>
            {t("pwa.update_action")}
          </Button>
        </div>
      ) : null}

      <Modal
        open={iosHelp}
        onOpenChange={setIosHelp}
        title={t("pwa.ios_title")}
        description={t("pwa.ios_body", { app_name: brand.app_name })}
        footer={
          <div className="flex justify-end">
            <Button variant="secondary" onClick={() => setIosHelp(false)}>
              {t("common.close")}
            </Button>
          </div>
        }
      >
        <ol className="list-decimal space-y-2 ps-5 text-sm text-ink-muted">
          <li>{t("pwa.ios_step_share")}</li>
          <li>{t("pwa.ios_step_add")}</li>
          <li>{t("pwa.ios_step_done")}</li>
        </ol>
      </Modal>
    </PwaContext.Provider>
  );
}

export function usePwa() {
  const context = useContext(PwaContext);
  if (!context) {
    return {
      installed: false,
      isOffline: false,
      updateReady: false,
      canInstall: false,
      install: async () => {},
      applyUpdate: () => {},
      needsIosHelp: false,
    };
  }
  return context;
}

export default PwaProvider;