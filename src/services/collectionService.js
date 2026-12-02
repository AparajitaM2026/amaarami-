import { adapter } from "@/api/adapter";

const call = (functionName, payload = {}) => adapter.functions.invoke(functionName, payload);

/** Curated collections and franchises, with their ordered titles. */
export const collectionService = {
  list: (filters = {}) => call("collections_list", filters),
  get: (id) => call("collection_get", { id }),
  upsert: (input) => call("collection_upsert", input),
  setItems: (id, title_ids) => call("collection_setItems", { id, title_ids }),
  changeStatus: (input) => call("collection_changeStatus", input),
  remove: (id) => call("collection_delete", { id }),
};

export default collectionService;