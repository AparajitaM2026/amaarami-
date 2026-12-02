import { adapter } from "@/api/adapter";

/** The append-only audit trail (read only, always). */
export const auditService = {
  /** → ListResult<AuditLog> — newest first, page_size 50. */
  list({ actor_user_id, entity_type, action, from, to } = {}) {
    return adapter.functions.invoke("audit_list", {
      actor_user_id,
      entity_type,
      action,
      from,
      to,
    });
  },
};

export default auditService;