import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/AuthContext";
import { useMyAccount, MY_ACCOUNT_KEY } from "@/hooks/useMyAccount";
import { useMyProfiles, MY_PROFILES_KEY } from "@/hooks/useMyProfiles";
import { accountService } from "@/services/accountService";
import { deviceService } from "@/services/deviceService";
import { settleAds } from "@/config/ads";
import { geoService } from "@/services/geoService";
import { getDeviceKey, describeDevice } from "@/lib/deviceKey";
import { getDeviceSession } from "@/lib/deviceSession";
import { readPendingSignup, clearPendingSignup } from "@/lib/pendingSignup";

/**
 * The subscriber session: bootstrap the account once per sign-in, register this
 * device, and keep the chosen profile (localStorage "active_profile_id") in sync
 * with the account's profiles.
 */
const ACTIVE_PROFILE_KEY = "active_profile_id";
const ActiveProfileContext = createContext(null);

export function ActiveProfileProvider({ children }) {
  const { isAuthenticated, isLoadingAuth } = useAuth();
  const queryClient = useQueryClient();
  const [bootstrapped, setBootstrapped] = useState(false);
  const [bootstrapError, setBootstrapError] = useState(null);
  const [activeProfileId, setActiveProfileId] = useState(null);
  const [storageReady, setStorageReady] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setActiveProfileId(window.localStorage.getItem(ACTIVE_PROFILE_KEY));
    setStorageReady(true);
  }, []);

  // Retry runs bootstrap and device registration again, clearing the error.
  const retry = useCallback(() => {
    setBootstrapError(null);
    setBootstrapped(false);
    setAttempt((value) => value + 1);
  }, []);

  useEffect(() => {
    if (isLoadingAuth) return undefined;
    if (!isAuthenticated) {
      setBootstrapped(false);
      setBootstrapError(null);
      return undefined;
    }
    let cancelled = false;
    (async () => {
      try {
        const pending = readPendingSignup();
        const devCountry = geoService.getCountry();
        await accountService.bootstrap({ dev_country: devCountry, consents: pending?.consents });
        if (pending) clearPendingSignup();
        await queryClient.invalidateQueries({ queryKey: MY_ACCOUNT_KEY });
        await queryClient.invalidateQueries({ queryKey: MY_PROFILES_KEY });
        // A device that cannot register (for example one whose session was
        // signed out) surfaces on the error screen below — never as a silent
        // redirect back to sign-in, which is what trapped the browser in a loop.
        await deviceService.registerCurrent({
          device_key: getDeviceKey(),
          ...describeDevice(),
          dev_country: devCountry,
          session_started_at: getDeviceSession().started_at,
        });
        if (!cancelled) {
          setBootstrapError(null);
          setBootstrapped(true);
        }
      } catch (error) {
        if (!cancelled) {
          setBootstrapError(error);
          setBootstrapped(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt, isAuthenticated, isLoadingAuth, queryClient]);

  const accountQuery = useMyAccount({ enabled: bootstrapped });
  const profilesQuery = useMyProfiles({ enabled: bootstrapped });
  const profiles = profilesQuery.data?.items ?? [];

  useEffect(() => {
    if (!storageReady || !profiles.length) return;
    setActiveProfileId((current) => {
      if (current && profiles.some((row) => row.id === current)) return current;
      window.localStorage.removeItem(ACTIVE_PROFILE_KEY);
      return null;
    });
  }, [profiles, storageReady]);

  const chosen = profiles.find((row) => row.id === activeProfileId);
  const isKids = Boolean(chosen?.is_kids);
  const adFreeUntil = accountQuery.data?.ad_free_until ?? null;
  const canSettleAds = Boolean(chosen) && accountQuery.isSuccess;
  useEffect(() => {
    if (canSettleAds) settleAds({ isKids, isAdFree: Boolean(adFreeUntil) });
  }, [canSettleAds, isKids, adFreeUntil]);

  const setActiveProfile = useCallback((profile) => {
    const id = typeof profile === "string" ? profile : (profile?.id ?? null);
    setActiveProfileId(id);
    if (typeof window === "undefined") return;
    if (id) window.localStorage.setItem(ACTIVE_PROFILE_KEY, id);
    else window.localStorage.removeItem(ACTIVE_PROFILE_KEY);
  }, []);

  const refresh = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: MY_PROFILES_KEY }),
      queryClient.invalidateQueries({ queryKey: MY_ACCOUNT_KEY }),
    ]);
  }, [queryClient]);

  const value = useMemo(() => {
    const activeProfile = profiles.find((row) => row.id === activeProfileId) ?? null;
    return {
      account: accountQuery.data?.account ?? null,
      accountDetails: accountQuery.data ?? null,
      profiles,
      maxProfiles: profilesQuery.data?.max_profiles ?? 5,
      activeProfile,
      activeProfileId,
      setActiveProfile,
      refresh,
      retry,
      isLoading:
        isLoadingAuth ||
        (isAuthenticated && !bootstrapped) ||
        (bootstrapped && (profilesQuery.isPending || accountQuery.isPending)),
      error: bootstrapError ?? profilesQuery.error ?? null,
    };
  }, [
    accountQuery.data,
    activeProfileId,
    bootstrapError,
    bootstrapped,
    isAuthenticated,
    isLoadingAuth,
    profiles,
    profilesQuery.data,
    profilesQuery.error,
    profilesQuery.isPending,
    refresh,
    retry,
    setActiveProfile,
  ]);

  return <ActiveProfileContext.Provider value={value}>{children}</ActiveProfileContext.Provider>;
}

export function useActiveProfile() {
  const context = useContext(ActiveProfileContext);
  if (!context) throw new Error("useActiveProfile must be used within <ActiveProfileProvider>");
  return context;
}

export default ActiveProfileProvider;