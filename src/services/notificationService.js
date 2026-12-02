import { adapter } from "@/api/adapter";

/** The bell: the signed-in user's notifications. */
const call = (functionName, payload = {}) => adapter.functions.invoke(functionName, payload);

export const notificationService = {
  list: () => call("notifications_list", {}),
  unreadCount: () => call("notifications_unreadCount", {}),
  markRead: (id) => call("notification_markRead", { id }),
  markAllRead: () => call("notifications_markAllRead", {}),
  preferences: () => call("notificationPreferences", { action: "get" }),
  savePreferences: (preferences) => call("notificationPreferences", { action: "save", ...preferences }),
  applyUnsubscribe: (token) => call("unsubscribe_apply", { token }),
};

export default notificationService;