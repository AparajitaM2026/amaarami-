import { adapter } from "@/api/adapter";

/** Outbound messages: the simulator's send and the dev mailbox read. */
export const messageService = {
  /** → OutboundMessage — recorded as simulated, never sent. */
  send({ channel, recipient, template_code, subject, body, variables }) {
    return adapter.functions.invoke("message_send", {
      channel,
      recipient,
      template_code,
      subject,
      body,
      variables,
    });
  },

  /** → ListResult<OutboundMessage> — { items, total, page, page_size } */
  listMailbox({ channel, recipient } = {}) {
    return adapter.functions.invoke("devMailbox_list", { channel, recipient });
  },
};

export default messageService;