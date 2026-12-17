import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useActiveProfile } from "@/components/profile/ActiveProfileContext";
import { usePublicSettings } from "@/hooks/usePublicSettings";
import { useAuth } from "@/lib/AuthContext";
import { MY_ACCOUNT_KEY } from "@/hooks/useMyAccount";
import { MY_PROFILES_KEY } from "@/hooks/useMyProfiles";
import { I18N_KEY, i18nService } from "@/services/i18nService";
import { accountService } from "@/services/accountService";
import { profileService } from "@/services/profileService";
import { setBundle, setLanguage } from "@/i18n";
import {
  FALLBACK_LANGUAGE,
  browserLanguage,
  fontHref,
  languageDirection,
  languageMeta,
  supportedLanguages,
} from "@/i18n/languages";

/**
 * The subscriber's interface language.
 *
 * Resolution order: the active profile's saved language, then the signed-in
 * user's own choice, then a visitor's stored choice, then the browser's, then
 * English. A switch is written straight back to where it came from — the active
 * profile, else the account, else localStorage — so a reload keeps it.
 *
 * The choice and the fetched dictionary are both cached locally, so a returning
 * reader gets their language and its wording on the first paint after hydration
 * instead of English.
 */
const STORAGE_KEY = "ui_language";
const CACHE_KEY = "ui_language_dictionary";
const LanguageContext = createContext(null);

function storage() {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null; // private mode: nothing is remembered
  }
}

function readStored() {
  try {
    return storage()?.getItem(STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

/** The last dictionary this browser used, replayed before the network answers. */
function readCache() {
  try {
    const raw = storage()?.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.code && parsed?.entries ? parsed : null;
  } catch {
    return null;
  }
}

function writeCache(code, entries, version) {
  try {
    storage()?.setItem(CACHE_KEY, JSON.stringify({ code, entries, version: version ?? "" }));
  } catch {
    /* the cache is an optimisation only */
  }
}

/** Swap the language stylesheet: only the active script's font is downloaded. */
function applyDocumentLanguage(language) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.lang = language;
  root.dir = languageDirection(language);
  const href = fontHref(language);
  const existing = document.getElementById("i18n-font");
  if (!href) {
    existing?.remove();
    return;
  }
  const link = existing ?? document.createElement("link");
  if (!existing) {
    link.id = "i18n-font";
    link.rel = "stylesheet";
    document.head.appendChild(link);
  }
  if (link.getAttribute("href") !== href) link.setAttribute("href", href);
}

export function LanguageProvider({ children }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { activeProfile, account } = useActiveProfile();
  const settings = usePublicSettings();
  const settingsReady = settings.isSuccess;
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  // The "who's watching" picker belongs to the account, not to any one profile:
  // it shows the account (or visitor) language until a profile is chosen.
  const onProfilePicker = pathname.startsWith("/profiles");

  const offered = useMemo(
    () => supportedLanguages(settings.data?.ui_languages),
    [settings.data?.ui_languages],
  );
  const codes = useMemo(() => offered.map((item) => item.code), [offered]);

  const [language, setLanguageState] = useState(FALLBACK_LANGUAGE);
  const chosenByUser = useRef(false);
  const lastProfileId = useRef(null);

  const apply = useCallback(
    (code, { persist = false } = {}) => {
      const next = codes.includes(code) ? code : FALLBACK_LANGUAGE;
      setLanguage(next);
      setLanguageState(next);
      applyDocumentLanguage(next);
      if (persist) {
        try {
          storage()?.setItem(STORAGE_KEY, next);
        } catch {
          /* the choice simply is not remembered */
        }
      }
      return next;
    },
    [codes],
  );

  // Before the first paint after hydration: replay the stored language and its
  // cached dictionary, so the previous choice never shows as English.
  useLayoutEffect(() => {
    const cached = readCache();
    const stored = readStored();
    if (cached?.code && (!stored || cached.code === stored)) {
      setBundle(cached.code, cached.entries, cached.version ?? "");
      setLanguage(cached.code);
      applyDocumentLanguage(cached.code);
      setLanguageState(cached.code);
    }
    if (stored) apply(stored);
  }, [apply]);

  // Then resolve authoritatively, once the offered list and session are known.
  useEffect(() => {
    if (!settingsReady) return;
    if (lastProfileId.current !== (activeProfile?.id ?? null)) {
      lastProfileId.current = activeProfile?.id ?? null;
      chosenByUser.current = false;
    }
    if (chosenByUser.current) return;
    const candidates = [
      onProfilePicker ? "" : activeProfile?.ui_language,
      user?.preferred_language,
      account?.language,
      readStored(),
      browserLanguage(codes),
    ];
    const next = candidates.find((code) => code && codes.includes(code)) ?? FALLBACK_LANGUAGE;
    apply(next);
  }, [
    account?.language,
    activeProfile?.id,
    activeProfile?.ui_language,
    apply,
    codes,
    onProfilePicker,
    settingsReady,
    user?.preferred_language,
  ]);

  const bundle = useQuery({
    queryKey: [...I18N_KEY, "bundle", language],
    queryFn: () => i18nService.bundle(language),
    enabled: language !== FALLBACK_LANGUAGE,
    staleTime: 5 * 60 * 1000,
    retry: 2,
  });

  // Register the bundle, then repaint: every t() call reads the module store.
  useEffect(() => {
    if (!bundle.data) return;
    const code = bundle.data.language ?? language;
    const entries = bundle.data.entries ?? {};
    setBundle(code, entries, bundle.data.version ?? "");
    writeCache(code, entries, bundle.data.version);
    router.invalidate();
  }, [bundle.data, language, router]);

  /**
   * Switch now, then persist: the profile that is watching, else the account,
   * plus this browser so the next visit starts correctly.
   */
  const setActiveLanguage = useCallback(
    async (code) => {
      chosenByUser.current = true;
      const next = apply(code, { persist: true });
      queryClient.invalidateQueries({ queryKey: ["catalog"] });
      router.invalidate();
      try {
        if (activeProfile?.id) {
          await profileService.update({ id: activeProfile.id, ui_language: next });
        } else if (user?.id) {
          await accountService.updateMe({ preferred_language: next });
        }
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: MY_PROFILES_KEY }),
          queryClient.invalidateQueries({ queryKey: MY_ACCOUNT_KEY }),
        ]);
        // Re-read the session so a later resolution sees the saved value.
        await router.invalidate();
      } catch {
        /* the interface already switched; the preference just was not saved */
      }
      return next;
    },
    [activeProfile?.id, apply, queryClient, router, user?.id],
  );

  const value = useMemo(
    () => ({
      language,
      dir: languageDirection(language),
      meta: languageMeta(language),
      languages: offered,
      setLanguage: setActiveLanguage,
      isLoading: language !== FALLBACK_LANGUAGE && bundle.isPending,
    }),
    [bundle.isPending, language, offered, setActiveLanguage],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    // Outside the provider (a dev showcase page, a test): English, no switching.
    const fallback = languageMeta(FALLBACK_LANGUAGE);
    return {
      language: FALLBACK_LANGUAGE,
      dir: "ltr",
      meta: fallback,
      languages: [fallback],
      setLanguage: async () => FALLBACK_LANGUAGE,
      isLoading: false,
    };
  }
  return context;
}

export default LanguageProvider;