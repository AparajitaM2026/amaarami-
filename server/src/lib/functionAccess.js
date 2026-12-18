import { prisma } from "./prisma.js";
import { isAuthorizedSuperAdmin } from "./auth.js";

/**
 * Who may call which backend function.
 *
 * Every function is a public HTTP endpoint, so the rule is default-deny: a name
 * that is in neither list below is for super admins only. Add a new viewer
 * function here on purpose; a new admin function needs nothing.
 */
const PUBLIC_FUNCTIONS = new Set([
  "account_bootstrap",
  "account_getMine",
  "authz_getMyAccess",
  "avatars_list",
  "campaign_getLanding",
  "catalog_browse",
  "catalog_getHome",
  "catalog_getTitle",
  "catalog_newAndPopular",
  "catalog_search",
  "devices_registerCurrent",
  "discovery_homepage",
  "featureFlags_getForMarket",
  "featureFlags_listMine",
  "help_article",
  "help_home",
  "help_search",
  "help_vote",
  "i18n_bundle",
  "legal_getDocument",
  "live_guide",
  "live_listChannels",
  "live_playbackStart",
  "market_resolveForCountry",
  "plans_listForMe",
  "playback_heartbeat",
  "playback_reportError",
  "playback_start",
  "playback_stop",
  "profiles_listMine",
  "ratings_list",
  "settings_getPublic",
  "shorts_event",
  "shorts_feed",
  "shorts_get",
  "subscription_getMine",
  "support_ticketCreatePublic",
  "system_health",
  "unsubscribe_apply",
]);

const MEMBER_FUNCTIONS = new Set([
  "account_updateMe",
  "billing_history",
  "checkout_confirm",
  "checkout_create",
  "consent_listMine",
  "consent_update",
  "content_requests",
  "continueWatching_list",
  "dataRequest_create",
  "dataRequests_listMine",
  "device_revoke",
  "devices_listMine",
  "devices_signOutAll",
  "history_hide",
  "history_hideAll",
  "history_list",
  "invoice_get",
  "notificationPreferences",
  "notification_markRead",
  "notifications_list",
  "notifications_markAllRead",
  "notifications_unreadCount",
  "playback_endOtherSession",
  "playback_progress",
  "profile_create",
  "profile_delete",
  "profile_removePin",
  "profile_setPin",
  "profile_update",
  "profile_verifyPin",
  "rating_get",
  "rating_set",
  "recommendations_becauseYouWatched",
  "reminder_toggle",
  "reminders_list",
  "shorts_like",
  "subscription_cancel",
  "subscription_reactivate",
  "support_ticketAct",
  "support_ticketCreate",
  "support_ticketGetMine",
  "support_ticketReply",
  "support_ticketsMine",
  "watchlist_list",
  "watchlist_toggle",
]);

/** A signed-out visitor has empty lists; asking for them is not an error. */
const EMPTY_FOR_GUESTS = new Set([
  "continueWatching_list",
  "history_list",
  "notifications_list",
  "rating_get",
  "recommendations_becauseYouWatched",
  "reminders_list",
  "watchlist_list",
]);

/** These take the profile's own id, as `id` or `profile_id`. */
const PROFILE_OWNER_FUNCTIONS = new Set([
  "profile_delete",
  "profile_removePin",
  "profile_setPin",
  "profile_update",
  "profile_verifyPin",
]);

const refuse = (reply, status, code, message) => {
  reply.status(status).send({ ok: false, error: { code, message } });
  return false;
};

/** The profile row when it belongs to the signed-in account, else null. */
export async function findOwnProfile(user, profileId) {
  if (!user?.id || !profileId) return null;
  const owner = await prisma.user.findUnique({ where: { id: user.id }, select: { account_id: true } });
  if (!owner?.account_id) return null;
  return prisma.profile.findFirst({ where: { id: String(profileId), account_id: owner.account_id } });
}

/**
 * Answers the request itself and returns false when the caller may not run the
 * function. Also drops a profile_id that is not the caller's own, so nobody can
 * read or write another person's list or progress.
 */
export async function authorizeFunction(functionName, payload, request, reply) {
  const isPublic = PUBLIC_FUNCTIONS.has(functionName);
  const isMember = MEMBER_FUNCTIONS.has(functionName);

  if (!isPublic && !isMember) {
    if (!request.user) return refuse(reply, 401, "unauthenticated", "Please sign in.");
    if (!(await isAuthorizedSuperAdmin(request.user))) {
      return refuse(reply, 403, "forbidden", "Super admin access required.");
    }
    return true;
  }

  if (isMember && !request.user) {
    if (EMPTY_FOR_GUESTS.has(functionName)) {
      reply.send({ ok: true, data: { items: [], total: 0 } });
      return false;
    }
    return refuse(reply, 401, "unauthenticated", "Please sign in.");
  }

  if (PROFILE_OWNER_FUNCTIONS.has(functionName)) {
    const own = await findOwnProfile(request.user, payload.id || payload.profile_id);
    if (!own) return refuse(reply, 404, "not_found", "Profile not found.");
    return true;
  }

  if (payload.profile_id) {
    const own = await findOwnProfile(request.user, payload.profile_id);
    if (!own) delete payload.profile_id;
  }
  return true;
}
