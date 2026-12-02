import { adapter } from "@/api/adapter";

/**
 * Subscriber-side Shorts. The backend only ever returns a clip the viewer may
 * see, with its video URL already signed for an hour.
 */
const call = (name, payload = {}) => adapter.functions.invoke(name, payload);

export const shortsService = {
  feed: ({ cursor, page_size, profile_id, anonymous_id, dev_country, viewed_ids, series, short_id, q } = {}) =>
    call("shorts_feed", { cursor, page_size, profile_id, anonymous_id, dev_country, viewed_ids, series, short_id, q }),

  get: ({ id, profile_id, anonymous_id, dev_country } = {}) =>
    call("shorts_get", { id, profile_id, anonymous_id, dev_country }),

  events: ({ batch, profile_id, anonymous_id, dev_country } = {}) =>
    call("shorts_event", { batch, profile_id, anonymous_id, dev_country }),

  like: ({ short_id, profile_id, liked }) => call("shorts_like", { short_id, profile_id, liked }),

  addToList: ({ profile_id, title_id }) => call("watchlist_toggle", { profile_id, title_id }),

  remind: ({ profile_id, title_id }) => call("reminder_toggle", { profile_id, title_id }),
};

export default shortsService;
