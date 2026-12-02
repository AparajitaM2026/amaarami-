import { adapter } from "@/api/adapter";

/** Terms, privacy and marketing consents. Each change is a new record. */
export const consentService = {
  /** → ListResult<ConsentRecord> of the latest record per type */
  listMine() {
    return adapter.functions.invoke("consent_listMine", {});
  },

  /** → ConsentRecord */
  update({ consent_type, is_granted }) {
    return adapter.functions.invoke("consent_update", { consent_type, is_granted });
  },
};

export default consentService;