import { adapter } from "@/api/adapter";

const call = (functionName, payload = {}) => adapter.functions.invoke(functionName, payload);

/** Licensors, licence windows, the availability tester and the expiry job. */
export const rightsService = {
  listLicensors: (search = "") => call("licensors_list", { search }),
  upsertLicensor: (input) => call("licensor_upsert", input),
  deleteLicensor: (id) => call("licensor_delete", { id }),

  listWindows: (filters = {}) => call("licenceWindows_list", filters),
  upsertWindow: (input) => call("licenceWindow_upsert", input),
  deleteWindow: (id) => call("licenceWindow_delete", { id }),
  unlicensedPublished: () => call("rights_unlicensedPublished"),
  checkAvailability: (input) => call("availability_check", input),
  runExpiryCheck: () => call("licence_expiryCheck"),
};

export default rightsService;