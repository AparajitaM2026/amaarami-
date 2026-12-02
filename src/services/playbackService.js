import { adapter } from "@/api/adapter";

/** Sessions, progress and the player's own reports. */
const call = (functionName, payload = {}) => adapter.functions.invoke(functionName, payload);

export const playbackService = {
  start: ({ profileId, titleId, episodeId = "", deviceKey, sessionStartedAt = "", country }) =>
    call("playback_start", {
      profile_id: profileId,
      title_id: titleId,
      episode_id: episodeId,
      device_key: deviceKey,
      session_started_at: sessionStartedAt,
      dev_country: country,
    }),

  heartbeat: ({ sessionId, positionSec, durationSec }) =>
    call("playback_heartbeat", {
      session_id: sessionId,
      position_sec: positionSec,
      duration_sec: durationSec,
    }),

  stop: ({ sessionId, positionSec, durationSec }) =>
    call("playback_stop", {
      session_id: sessionId,
      position_sec: positionSec,
      duration_sec: durationSec,
    }),

  /** Last position when the page is being unloaded — must not be dropped. */
  stopOnUnload: ({ sessionId, positionSec, durationSec }) =>
    adapter.functions.invokeOnUnload("playback_stop", {
      session_id: sessionId,
      position_sec: positionSec,
      duration_sec: durationSec,
    }),

  endOtherSession: (sessionId) => call("playback_endOtherSession", { session_id: sessionId }),

  reportError: ({ sessionId, errorCode, message, playerVersion, browser }) =>
    call("playback_reportError", {
      session_id: sessionId,
      error_code: errorCode,
      message,
      player_version: playerVersion,
      browser,
    }),
};

export default playbackService;