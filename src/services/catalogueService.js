import { adapter } from "@/api/adapter";

/**
 * The catalogue back office: reference data, people, titles, seasons, episodes
 * and the publishing queue. Every method calls one backend function; no entity
 * is touched directly.
 */
const call = (functionName, payload = {}) => adapter.functions.invoke(functionName, payload);

export const catalogueService = {
  /* reference data */
  listLanguages: () => call("languages_list"),
  upsertLanguage: (input) => call("language_upsert", input),
  listGenres: () => call("genres_list"),
  upsertGenre: (input) => call("genre_upsert", input),
  reorderGenres: (ids) => call("genres_reorder", { ids }),
  listTags: (tagType) => call("tags_list", { tag_type: tagType }),
  upsertTag: (input) => call("tag_upsert", input),
  deleteTag: (id) => call("tag_delete", { id }),

  /* people */
  listPeople: ({ search = "" } = {}) => call("people_list", { search }),
  getPerson: (id) => call("person_get", { id }),
  upsertPerson: (input) => call("person_upsert", input),
  deletePerson: (id) => call("person_delete", { id }),

  /* titles */
  listTitles: (filters = {}) => call("titles_list", filters),
  getTitle: (id) => call("title_get", { id }),
  createTitle: (input) => call("title_create", input),
  updateTitle: (input) => call("title_update", input),
  deleteTitle: (id) => call("title_delete", { id }),
  setGenres: ({ id, genres }) => call("title_setGenres", { id, genres }),
  setTags: ({ id, tag_ids }) => call("title_setTags", { id, tag_ids }),
  setCredits: ({ id, credits }) => call("title_setCredits", { id, credits }),
  upsertLocalization: (input) => call("title_upsertLocalization", input),
  changeStatus: (input) => call("title_changeStatus", input),
  bulkChangeStatus: (input) => call("titles_bulkChangeStatus", input),

  /* seasons + episodes */
  upsertSeason: (input) => call("season_upsert", input),
  deleteSeason: (id) => call("season_delete", { id }),
  listEpisodes: (seasonId) => call("episodes_list", { season_id: seasonId }),
  upsertEpisode: (input) => call("episode_upsert", input),
  deleteEpisode: (id) => call("episode_delete", { id }),
  reorderEpisodes: ({ season_id, ids }) => call("episodes_reorder", { season_id, ids }),
  changeEpisodeStatus: (input) => call("episode_changeStatus", input),

  /* publishing + development */
  publishingQueue: () => call("publishing_queue"),
  loadSamples: () => call("catalogue_loadSamples"),
  deleteSamples: () => call("catalogue_deleteSamples"),
};

export default catalogueService;