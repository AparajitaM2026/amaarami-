import { adminStore } from "./adminStore.js";

/** A stored id → value map; a name that was never written is an empty one. */
export const storeMap = (name) => {
  const value = adminStore.data[name];
  return value && !Array.isArray(value) ? value : {};
};

/** Fields the database has no column for, kept per record (title_meta, live_meta…). */
export const metaOf = (name, id) => storeMap(name)[id] || {};

export const saveMeta = (name, id, patch) => {
  const map = storeMap(name);
  adminStore.set(name, { ...map, [id]: { ...map[id], ...patch } });
};

export const dropMeta = (name, id) => {
  const { [id]: _gone, ...rest } = storeMap(name);
  adminStore.set(name, rest);
};
