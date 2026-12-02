import { adapter } from "@/api/adapter";

/** Inbound provider events: the log, the replay action and the dev emitter. */
export const integrationService = {
  /** → ListResult<IntegrationEvent> — { items, total, page, page_size } */
  listEvents({ provider, capability, processing_status, from, to } = {}) {
    return adapter.functions.invoke("integration_listEvents", {
      provider,
      capability,
      processing_status,
      from,
      to,
    });
  },

  /** → IntegrationEvent */
  replay(id) {
    return adapter.functions.invoke("integration_replayEvent", { id });
  },

  /** → { id, processing_status } */
  emitTestEvent() {
    return adapter.functions.invoke("simulator_emitTestEvent", {});
  },
};

export default integrationService;