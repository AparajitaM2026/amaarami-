import { adapter } from "@/api/adapter";

/** Continue Watching, history, My List, thumbs ratings and reminders. */
const call = (functionName, payload = {}) => adapter.functions.invoke(functionName, payload);

export const engagementService = {
  continueWatching: ({ profileId, country }) =>
    call("continueWatching_list", { profile_id: profileId, dev_country: country }),

  history: ({ profileId, country }) =>
    call("history_list", { profile_id: profileId, dev_country: country }),

  hideHistory: ({ profileId, titleId = "", episodeId = "" }) =>
    call("history_hide", { profile_id: profileId, title_id: titleId, episode_id: episodeId }),

  hideAllHistory: (profileId) => call("history_hideAll", { profile_id: profileId }),

  watchlist: ({ profileId, country }) =>
    call("watchlist_list", { profile_id: profileId, dev_country: country }),

  toggleWatchlist: ({ profileId, titleId, country }) =>
    call("watchlist_toggle", { profile_id: profileId, title_id: titleId, dev_country: country }),

  setRating: ({ profileId, titleId, value }) =>
    call("rating_set", { profile_id: profileId, title_id: titleId, value }),

  ratings: (profileId) => call("rating_get", { profile_id: profileId }),

  becauseYouWatched: ({ profileId, country }) =>
    call("recommendations_becauseYouWatched", { profile_id: profileId, dev_country: country }),

  toggleReminder: ({ profileId, titleId, country }) =>
    call("reminder_toggle", { profile_id: profileId, title_id: titleId, dev_country: country }),

  reminders: (profileId) => call("reminders_list", { profile_id: profileId }),
};

export default engagementService;