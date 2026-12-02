import { adapter } from "@/api/adapter";

/** Subscriber-side Live TV. Nothing here ever receives a stream URL except start(). */
const call = (name, payload = {}) => adapter.functions.invoke(name, payload);

export const liveService = {
  guide: ({ profile_id, country } = {}) => call("live_guide", { profile_id, country }),

  start: ({ slug, profile_id, device_key, dev_country, device_type, device_name, platform, session_started_at, use_backup }) =>
    call("live_playbackStart", {
      slug,
      profile_id,
      device_key,
      dev_country,
      device_type,
      device_name,
      platform,
      session_started_at,
      use_backup,
    }),

  heartbeat: (session_id) => call("playback_heartbeat", { session_id }).catch(() => null),
  stop: (session_id) => call("playback_stop", { session_id, ended: true }).catch(() => null),
  endOtherSession: (session_id) => call("playback_endOtherSession", { session_id }),
};

export default liveService;