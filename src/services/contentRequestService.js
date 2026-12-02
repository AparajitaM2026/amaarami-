import { adapter } from "@/api/adapter";

const call = (functionName, payload = {}) => adapter.functions.invoke(functionName, payload);

/** Title requests: the subscriber form and the staff queue. */
export const contentRequestService = {
  create: (payload) => call("content_requests", { action: "create", ...payload }),
  mine: () => call("content_requests", { action: "mine" }),
  adminList: (filters = {}) => call("contentRequests_admin", { action: "list", ...filters }),
  adminUpdate: (payload) => call("contentRequests_admin", { action: "update", ...payload }),
};

export default contentRequestService;