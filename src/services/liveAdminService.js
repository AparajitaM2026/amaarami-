import { adapter } from "@/api/adapter";

/**
 * Live TV back office. Screens call these; only this file knows the function's
 * name and its { action, input } envelope.
 */
const call = (action, input = {}) => adapter.functions.invoke("live_admin", { action, input });

export const liveAdminService = {
  options: () => call("options"),
  list: (filters = {}) => call("list", filters),
  get: (channelId) => call("get", { channel_id: channelId }),
  upsert: (input) => call("upsert", input),
  activate: (channelId) => call("activate", { channel_id: channelId }),
  suspend: (channelId, reason) => call("suspend", { channel_id: channelId, reason }),
  testStream: (url) => call("testStream", { url }),
  checkNow: (channelId) => adapter.functions.invoke("live_healthCheck", { channel_id: channelId }),
};

export default liveAdminService;