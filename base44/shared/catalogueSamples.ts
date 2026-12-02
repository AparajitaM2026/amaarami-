/**
 * Development sample catalogue — invented titles, people and artwork. No real
 * films, people or logos. Slugs carry the "sample-" prefix so the delete action
 * can find every one of them.
 */

export const SAMPLE_PREFIX = "sample-";

export const SAMPLE_ARTWORK_BASE = "https://media.base44.com/images/public/6aec69fdc3f30f56f49fb2a7";

export const SAMPLE_PEOPLE = Object.freeze([
  { name: "Ada Nwosu", bio: "Director known for quiet, character-led drama." },
  { name: "Tunde Bello", bio: "Actor working across film and stage." },
  { name: "Mariam Al-Sayed", bio: "Actor and writer." },
  { name: "Luca Ferri", bio: "Composer scoring independent cinema." },
  { name: "Priya Raghavan", bio: "Actor and dancer." },
]);

export const SAMPLE_TITLES = Object.freeze([
  {
    slug: "sample-nine-winters",
    type: "movie",
    original_title: "Nine Winters",
    release_year: 2015,
    runtime_min: 112,
    genres: ["Drama", "Mystery"],
    director: "Ada Nwosu",
    cast: ["Tunde Bello", "Priya Raghavan"],
    tagline: "Nine winters, one question.",
    synopsis_short: "A cartographer returns to a valley that has kept a secret for nine winters.",
    synopsis_long:
      "A cartographer returns to the valley she mapped as a student and finds the map has changed without her. Across nine winters the town has kept one question open, and she is the only person who can answer it.",
    poster: "2dbbc0f02_generated_image.png",
    landscape: "f628f760d_generated_image.png",
  },
  {
    slug: "sample-the-understudy",
    type: "movie",
    original_title: "The Understudy",
    release_year: 2019,
    runtime_min: 98,
    genres: ["Drama", "Thriller"],
    director: "Ada Nwosu",
    cast: ["Mariam Al-Sayed", "Tunde Bello"],
    tagline: "Every night someone is watching.",
    synopsis_short: "An understudy learns the lead's lines better than the lead does.",
    synopsis_long:
      "When the lead of a failing production stops showing up, her understudy steps in. What begins as a lucky break turns into something stranger as she starts to live the part off stage.",
    poster: "2b90487c9_generated_image.png",
    landscape: "985b27747_generated_image.png",
  },
  {
    slug: "sample-second-shift",
    type: "movie",
    original_title: "Second Shift",
    release_year: 2021,
    runtime_min: 104,
    genres: ["Crime", "Thriller"],
    director: "Luca Ferri",
    cast: ["Priya Raghavan", "Tunde Bello"],
    tagline: "The city is different at four in the morning.",
    synopsis_short: "Two night-shift workers witness something they were never meant to see.",
    synopsis_long:
      "Two night-shift workers at a parcel depot see a van unload at four in the morning. The next day the depot's records show no such delivery, and the pair have to decide how much they want to know.",
    poster: "69d8ec6be_generated_image.png",
    landscape: "2f0b4f38d_generated_image.png",
  },
  {
    slug: "sample-glass-harbour",
    type: "movie",
    original_title: "Glass Harbour",
    release_year: 2018,
    runtime_min: 121,
    genres: ["Drama", "Romance"],
    director: "Ada Nwosu",
    cast: ["Mariam Al-Sayed", "Priya Raghavan"],
    tagline: "Some harbours only open once.",
    synopsis_short: "A glassblower and a harbour pilot meet in a town that closes at dusk.",
    synopsis_long:
      "A glassblower and a harbour pilot keep meeting in a town that closes at dusk. Over one summer they build something delicate, and then the harbour changes hands.",
    poster: "3bcefb8e1_generated_image.png",
    landscape: "197524613_generated_image.png",
  },
  {
    slug: "sample-harbour-lights",
    type: "series",
    original_title: "Harbour Lights",
    release_year: 2024,
    runtime_min: null,
    seasons: 2,
    genres: ["Drama", "Mystery"],
    director: "Ada Nwosu",
    cast: ["Tunde Bello", "Mariam Al-Sayed"],
    tagline: "The lights come on for a reason.",
    synopsis_short: "A harbour town's lights switch on by themselves, one house at a time.",
    synopsis_long:
      "Every night, one more house in a small harbour town lights up without anyone inside. A ferry engineer and a local journalist try to work out what the pattern means before it reaches the water.",
    poster: "1d3a09051_generated_image.png",
    landscape: "bda893fa6_generated_image.png",
  },
  {
    slug: "sample-paper-cities",
    type: "series",
    original_title: "Paper Cities",
    release_year: 2023,
    runtime_min: null,
    seasons: 2,
    genres: ["Sci-Fi", "Drama"],
    director: "Luca Ferri",
    cast: ["Priya Raghavan", "Mariam Al-Sayed"],
    tagline: "Maps are only promises.",
    synopsis_short: "Planners build model cities that quietly start predicting the real ones.",
    synopsis_long:
      "A team of planners builds paper models of cities that have not been built yet. When the models start matching real streets, the team has to decide whether to keep folding or stop.",
    poster: "1520222d9_generated_image.png",
    landscape: "57ca7fe23_generated_image.png",
  },
]);

export const SAMPLE_EPISODE_NAMES = Object.freeze(["First Light", "The Long Edit", "Static Bloom"]);

/** The stream the simulator serves for every sample asset. */
export const SAMPLE_FALLBACK_HLS_URL = "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8";

export const SAMPLE_LICENSOR_NAME = "Sample Licensor";

/** A small English WebVTT file, stored as a data URL so samples need no upload. */
const SAMPLE_VTT =
  "WEBVTT\n\n00:00:00.000 --> 00:00:04.000\nSample subtitles for development.\n\n00:00:04.000 --> 00:00:08.000\nReplace these with the real captions.\n";

export const SAMPLE_SUBTITLE_URL = `data:text/vtt;charset=utf-8,${encodeURIComponent(SAMPLE_VTT)}`;

export function sampleArtworkUrl(file) {
  return `${SAMPLE_ARTWORK_BASE}/${file}`;
}

export default SAMPLE_TITLES;