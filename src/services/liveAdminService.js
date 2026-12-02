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
  seedTest: () => call("seedTest"),
  checklist: (channelId) => call("checklist", { channel_id: channelId }),
  epgList: (channelId) => call("epg_list", { channel_id: channelId }),
  epgUpsert: (input) => call("epg_upsert", input),
  epgDelete: (id) => call("epg_delete", { id }),
  epgImport: (input) => call("epg_import", input),
  checkNow: (channelId) => adapter.functions.invoke("live_healthCheck", { channel_id: channelId }),

  // The signed agreement is a licence document: stored privately and signed
  // again whenever it is opened.
  uploadAgreement: (file) => adapter.files.uploadPrivate(file),
  agreementUrl: (fileUri) => adapter.files.signedUrl(fileUri, 300),
};

export default liveAdminService;