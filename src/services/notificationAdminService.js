import { adapter } from "@/api/adapter";

const call = (functionName, payload = {}) => adapter.functions.invoke(functionName, payload);

/** Templates, broadcasts and the delivery log. */
export const notificationAdminService = {
  templates: () => call("notificationTemplates", { action: "list" }),
  saveTemplate: (payload) => call("notificationTemplates", { action: "upsert", ...payload }),
  testTemplate: (id) => call("notificationTemplates", { action: "sendTest", id }),
  generateTemplateTranslation: (payload) =>
    call("notificationTemplates", { action: "generateTranslation", ...payload }),
  preferences: () => call("notificationPreferences", { action: "get" }),
  savePreferences: (preferences) => call("notificationPreferences", { action: "save", ...preferences }),
  broadcasts: () => call("broadcasts", { action: "list" }),
  preview: (payload) => call("broadcasts", { action: "preview", ...payload }),
  saveBroadcast: (payload) => call("broadcasts", { action: "save", ...payload }),
  sendBroadcast: (id) => call("broadcasts", { action: "send", id }),
  testBroadcast: (payload) => call("broadcasts", { action: "sendTest", ...payload }),
  cancelBroadcast: (id) => call("broadcasts", { action: "cancel", id }),
  deliveryLog: () => call("broadcasts", { action: "log" }),
  runDailyJobs: () => call("jobs_runDaily", { scope: "all" }),
};

export default notificationAdminService;