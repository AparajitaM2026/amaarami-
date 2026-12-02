import { adapter } from "@/api/adapter";

/**
 * Everything a subscriber browses. One backend function per surface; the
 * visibility rule (country, licence window, maturity, plan) runs server side.
 */
const call = (functionName, payload = {}) => adapter.functions.invoke(functionName, payload);

export const catalogService = {
  getHome: ({ profileId, country }) =>
    call("catalog_getHome", { profile_id: profileId, dev_country: country }),

  browse: ({ profileId, country, type, genreId = "", sort = "popular", page = 1 }) =>
    call("catalog_browse", {
      profile_id: profileId,
      dev_country: country,
      type,
      genre_id: genreId,
      sort,
      page,
    }),

  newAndPopular: ({ profileId, country, tab }) =>
    call("catalog_newAndPopular", { profile_id: profileId, dev_country: country, tab }),

  getCollection: ({ profileId, country, slug = "", collectionId = "" }) =>
    call("catalog_getCollection", {
      profile_id: profileId,
      dev_country: country,
      slug,
      collection_id: collectionId,
    }),

  getTitle: ({ profileId, country, slug = "", titleId = "" }) =>
    call("catalog_getTitle", {
      profile_id: profileId,
      dev_country: country,
      slug,
      title_id: titleId,
    }),

  search: ({ profileId, country, q, type = "", genreId = "", language = "", yearFrom = "", yearTo = "", page = 1 }) =>
    call("catalog_search", {
      profile_id: profileId,
      dev_country: country,
      q,
      type,
      genre_id: genreId,
      language,
      year_from: yearFrom,
      year_to: yearTo,
      page,
    }),
};

export default catalogService;