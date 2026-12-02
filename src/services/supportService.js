import { adapter } from "@/api/adapter";

const call = (functionName, payload = {}) => adapter.functions.invoke(functionName, payload);

/** Support tickets: both contact forms, the conversation and the staff inbox. */
export const supportService = {
  create: (payload) => call("support_ticketCreate", payload),
  createPublic: (payload) => call("support_ticketCreatePublic", payload),
  mine: () => call("support_ticketsMine"),
  get: (id) => call("support_ticketGet", { id }),
  getMine: (id) => call("support_ticketGetMine", { id }),
  reply: (payload) => call("support_ticketReply", payload),
  act: (payload) => call("support_ticketAct", payload),
  adminList: (filters = {}) => call("support_ticketsList", filters),
  accountTickets: (accountId) => call("support_ticketsList", { account_id: accountId, status: [] }),
  cannedList: () => call("support_cannedReplies", { action: "list" }),
  cannedUpsert: (payload) => call("support_cannedReplies", { action: "upsert", ...payload }),
  cannedDeactivate: (id) => call("support_cannedReplies", { action: "deactivate", id }),
};

export default supportService;