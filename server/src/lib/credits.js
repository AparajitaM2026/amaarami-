import { adminStore } from "./adminStore.js";
import { TITLE_CREDITS_DATA } from "./titleData.js";

const ROLE_ALIASES = { cast: "actor", lead: "actor", supporting: "actor" };
const GROUPS = { directors: "director", writers: "writer", producers: "producer", music: "music" };

const splitNames = (value) =>
  String(value || "")
    .split(/,\s*/)
    .map((name) => name.trim())
    .filter(Boolean);

/** { cast, directors, writers, producers } → flat rows. */
function fromGroups(data) {
  const rows = (data.cast || []).map((row) => ({
    credit_role: "actor",
    name: typeof row === "string" ? row : row?.name,
    character_name: row?.character || "",
  }));
  for (const [group, credit_role] of Object.entries(GROUPS)) {
    for (const name of data[group] || []) rows.push({ credit_role, name, character_name: "" });
  }
  return rows.filter((row) => row.name);
}

/**
 * The people of a title, in order: what the admin panel saved, else the list
 * shipped with the first films, else what the import script wrote.
 */
export function titleCredits(titleId) {
  const saved = adminStore.data.title_credits?.[titleId];
  if (Array.isArray(saved) && saved.some((row) => row.credit_role)) return saved;
  if (TITLE_CREDITS_DATA[titleId]) return fromGroups(TITLE_CREDITS_DATA[titleId]);
  if (Array.isArray(saved)) {
    return saved.flatMap((row) =>
      splitNames(row.person_name || row.name).map((name) => ({
        credit_role: ROLE_ALIASES[row.role] || row.role || "actor",
        name,
        character_name: "",
      })),
    );
  }
  return saved ? fromGroups(saved) : [];
}

/** The names with one role. */
export const creditNames = (titleId, role) =>
  titleCredits(titleId)
    .filter((row) => row.credit_role === role)
    .map((row) => row.name);
