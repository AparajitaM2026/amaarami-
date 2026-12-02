import { adapter } from "@/api/adapter";

/** Legal documents: the public reader and the admin editor. */
export const legalService = {
  /** → LegalDocument (latest published version for a market) */
  getDocument({ doc_type, market, language_code }) {
    return adapter.functions.invoke("legal_getDocument", { doc_type, market, language_code });
  },

  /** Admin → ListResult<LegalDocument> (every version) */
  listForAdmin() {
    return adapter.functions.invoke("admin_legal_list", {});
  },

  /** Admin → LegalDocument */
  upsert({ id, doc_type, market, language_code, version, body }) {
    return adapter.functions.invoke("admin_legal_upsert", {
      id,
      doc_type,
      market,
      language_code,
      version,
      body,
    });
  },

  /** Admin → LegalDocument (published_at set) */
  publish(id) {
    return adapter.functions.invoke("admin_legal_publish", { id });
  },
};

export default legalService;