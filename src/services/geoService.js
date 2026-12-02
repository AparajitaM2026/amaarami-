import { COUNTRY_CODES, normalizeCountryCode } from "@/domain/countries";

/**
 * GeoProvider simulator.
 *
 * The country a visitor is treated as being in comes from the dev country
 * switcher, kept in localStorage under "dev_country". Later prompts pass it to
 * backend functions as `dev_country`. Nothing here touches the network.
 */
const STORAGE_KEY = "dev_country";
const DEFAULT_COUNTRY = "IN";
const CHANGE_EVENT = "dev-country-change";

function readStored() {
  if (typeof window === "undefined") return null;
  const stored = normalizeCountryCode(window.localStorage.getItem(STORAGE_KEY));
  return COUNTRY_CODES.includes(stored) ? stored : null;
}

export const geoService = {
  /** The simulated visitor country; India until the switcher says otherwise. */
  getCountry() {
    return readStored() ?? DEFAULT_COUNTRY;
  },

  setCountry(country) {
    const code = normalizeCountryCode(country);
    if (typeof window === "undefined" || !COUNTRY_CODES.includes(code)) return;
    window.localStorage.setItem(STORAGE_KEY, code);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  },

  /** Notifies on every switcher change; returns an unsubscribe function. */
  subscribe(listener) {
    if (typeof window === "undefined") return () => {};
    const handler = () => listener(readStored() ?? DEFAULT_COUNTRY);
    window.addEventListener(CHANGE_EVENT, handler);
    return () => window.removeEventListener(CHANGE_EVENT, handler);
  },
};

export default geoService;