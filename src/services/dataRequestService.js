import { adapter } from "@/api/adapter";

/** Access, correction and deletion requests. */
export const dataRequestService = {
  /** Subscriber → DataRequest */
  create({ request_type, details }) {
    return adapter.functions.invoke("dataRequest_create", { request_type, details });
  },

  /** Subscriber → ListResult<DataRequest> */
  listMine() {
    return adapter.functions.invoke("dataRequests_listMine", {});
  },

  /** Admin → ListResult<DataRequest + user email> */
  listForAdmin({ status } = {}) {
    return adapter.functions.invoke("admin_dataRequests_list", { status });
  },

  /** Admin → DataRequest */
  update({ id, status, note, handled_by }) {
    return adapter.functions.invoke("admin_dataRequest_update", { id, status, note, handled_by });
  },
};

export default dataRequestService;