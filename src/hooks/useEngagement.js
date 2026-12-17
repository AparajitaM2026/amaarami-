import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { engagementService } from "@/services/engagementService";
import { notificationService } from "@/services/notificationService";

/**
 * My List, thumbs and reminders belong to a profile. A visitor who taps one is
 * taken to sign in, a member without a profile to the profile picker.
 */
function askForAccount(error) {
  if (typeof window === "undefined") return;
  const here = encodeURIComponent(window.location.pathname);
  if (error?.code === "unauthenticated") window.location.assign(`/login?returnTo=${here}`);
  else if (error?.details?.reason === "profile_required") window.location.assign(`/profiles?next=${here}`);
}

export const watchlistKey = (profileId) => ["engagement", "watchlist", profileId];
export const ratingsKey = (profileId) => ["engagement", "ratings", profileId];
export const historyKey = (profileId) => ["engagement", "history", profileId];
export const remindersKey = (profileId) => ["engagement", "reminders", profileId];
export const notificationsKey = ["engagement", "notifications"];

/** My List for one profile, plus the toggle every surface shares. */
export function useWatchlist(profileId, country) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: watchlistKey(profileId),
    queryFn: () => engagementService.watchlist({ profileId, country }),
    enabled: Boolean(profileId),
  });

  const mutation = useMutation({
    mutationFn: (titleId) => engagementService.toggleWatchlist({ profileId, titleId, country }),
    onError: askForAccount,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: watchlistKey(profileId) });
      queryClient.invalidateQueries({ queryKey: ["catalog"] });
    },
  });

  const ids = new Set((query.data?.items ?? []).map((row) => row.title_id));
  return { query, mutation, inList: (titleId) => ids.has(titleId) };
}

/** This profile's thumbs votes. */
export function useRatings(profileId) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ratingsKey(profileId),
    queryFn: () => engagementService.ratings(profileId),
    enabled: Boolean(profileId),
  });

  const mutation = useMutation({
    mutationFn: ({ titleId, value }) => engagementService.setRating({ profileId, titleId, value }),
    onError: askForAccount,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ratingsKey(profileId) }),
  });

  const votes = new Map((query.data?.items ?? []).map((row) => [row.title_id, row.value]));
  return { query, mutation, valueFor: (titleId) => votes.get(titleId) ?? null };
}

/** Viewing history for the account page. */
export function useHistory(profileId, country) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: historyKey(profileId),
    queryFn: () => engagementService.history({ profileId, country }),
    enabled: Boolean(profileId),
  });

  const hide = useMutation({
    mutationFn: ({ titleId = "", episodeId = "" }) =>
      engagementService.hideHistory({ profileId, titleId, episodeId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: historyKey(profileId) });
      queryClient.invalidateQueries({ queryKey: ["catalog", "home"] });
    },
  });

  const hideAll = useMutation({
    mutationFn: () => engagementService.hideAllHistory(profileId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: historyKey(profileId) });
      queryClient.invalidateQueries({ queryKey: ["catalog", "home"] });
    },
  });

  return { query, hide, hideAll };
}

/** Reminders on upcoming titles. */
export function useReminders(profileId, country) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: remindersKey(profileId),
    queryFn: () => engagementService.reminders(profileId),
    enabled: Boolean(profileId),
  });

  const mutation = useMutation({
    mutationFn: (titleId) => engagementService.toggleReminder({ profileId, titleId, country }),
    onError: askForAccount,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: remindersKey(profileId) }),
  });

  const ids = new Set((query.data?.items ?? []).map((row) => row.title_id));
  return { query, mutation, isSet: (titleId) => ids.has(titleId) };
}

/** The notification bell. */
export function useNotifications(enabled = true) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: notificationsKey,
    queryFn: () => notificationService.list(),
    enabled,
    refetchInterval: 60_000,
  });

  const markRead = useMutation({
    mutationFn: (id) => notificationService.markRead(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationsKey }),
  });

  const markAllRead = useMutation({
    mutationFn: () => notificationService.markAllRead(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationsKey }),
  });

  const items = query.data?.items ?? [];
  return {
    query,
    items,
    unread: items.filter((row) => !row.read_at).length,
    markRead,
    markAllRead,
  };
}