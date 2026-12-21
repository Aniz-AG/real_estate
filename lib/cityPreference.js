import { citiesFor } from "@/lib/countryCities";
import { COUNTRY_CODES, DEFAULT_COUNTRY, countryPlace, normalizeCountryCode } from "@/lib/countries";
import { setCityFor } from "@/redux/slices/propertySlice";

// The city a visitor picked, one per country, kept in this browser.
//
// Only the visitor sets it: the navbar's city list, "Your city" (the signed-in
// account's city), the home page's city index, or a /browse?city= link they
// opened. Nothing picks a city by itself (no location lookup, no account city
// applied on sign-in). Empty means All cities.
//
// A city is only ever kept for its own country: Delhi can't be the UAE city.
// India keeps the original keys, so picks saved before countries existed
// still apply.
const CITY_KEY = "selectedCity";
const SOURCE_KEY = "selectedCitySource";
const LEGACY_FALLBACK_KEY = "cityIsAutoFallback";
// Bumped when stored picks need a one-time clean-up (see cleanUpOnce).
const VERSION_KEY = "cityPrefVersion";
const VERSION = "2";

const codeOf = (country) => normalizeCountryCode(country) || DEFAULT_COUNTRY;
const keysFor = (country) => {
  const code = codeOf(country);
  return code === DEFAULT_COUNTRY
    ? { city: CITY_KEY, source: SOURCE_KEY }
    : { city: `${CITY_KEY}:${code}`, source: `${SOURCE_KEY}:${code}` };
};

// Free-text city names (profiles, links) → the canonical spelling used by
// listings and the city picker, or the trimmed input if unknown.
export function canonicalCity(name, country = DEFAULT_COUNTRY) {
  const value = typeof name === "string" ? name.trim() : "";
  if (!value) return "";
  const match = citiesFor(country).find((c) => c.name.toLowerCase() === value.toLowerCase());
  return match ? match.name : value;
}

// Whether a name is one of the country's known cities.
export function isKnownCity(name, country = DEFAULT_COUNTRY) {
  const value = typeof name === "string" ? name.trim().toLowerCase() : "";
  return Boolean(value) && citiesFor(country).some((c) => c.name.toLowerCase() === value);
}

// A known city of another country and not of this one: "Delhi" can't be the
// UAE city. Free-text cities that no list knows are still allowed.
export function belongsElsewhere(name, country) {
  const code = codeOf(country);
  if (!name || isKnownCity(name, code)) return false;
  return COUNTRY_CODES.some((other) => other !== code && isKnownCity(name, other));
}

// What to tell a visitor who asked for another country's city here.
export function foreignCityNote(name, country) {
  const code = codeOf(country);
  const home = COUNTRY_CODES.find((other) => other !== code && isKnownCity(name, other));
  return `${canonicalCity(name, home)} is in ${countryPlace(home)}, not ${countryPlace(code)}. Use Explore International to browse there.`;
}

const forget = (keys) => {
  localStorage.removeItem(keys.city);
  localStorage.removeItem(keys.source);
};

// Older builds saved cities nobody picked: the phone's location ("geo"), the
// account's city on sign-in ("profile"), a silent Jaipur placeholder, and
// cities without a source (which may have come from either). Drop those
// once; keep real picks.
function cleanUpOnce() {
  if (localStorage.getItem(VERSION_KEY) === VERSION) return;
  if (localStorage.getItem(LEGACY_FALLBACK_KEY) === "true") localStorage.removeItem(CITY_KEY);
  localStorage.removeItem(LEGACY_FALLBACK_KEY);
  COUNTRY_CODES.forEach((code) => {
    const keys = keysFor(code);
    if (localStorage.getItem(keys.source) !== "manual") forget(keys);
  });
  localStorage.setItem(VERSION_KEY, VERSION);
}

// The pick saved for one country, or "".
export function readStoredCity(country = DEFAULT_COUNTRY) {
  if (typeof window === "undefined") return "";
  try {
    cleanUpOnce();
    const keys = keysFor(country);
    const city = localStorage.getItem(keys.city) || "";
    if (belongsElsewhere(city, country)) {
      forget(keys);
      return "";
    }
    return city;
  } catch {
    return ""; // storage blocked: All cities
  }
}

// Every country's pick: { IN: "Pune", AE: "" }.
export function readStoredCities() {
  return Object.fromEntries(COUNTRY_CODES.map((code) => [code, readStoredCity(code)]));
}

function storeCity(city, country) {
  try {
    const keys = keysFor(country);
    if (city) {
      localStorage.setItem(keys.city, city);
      localStorage.setItem(keys.source, "manual");
    } else {
      forget(keys);
    }
  } catch {
    // Storage blocked: the pick lasts for this visit only.
  }
}

// The visitor picked a city in `country` ("" = All cities). Saved for that
// country only and shown at once. A city of another country is ignored.
// Returns the city kept, or null if it was refused.
export function rememberCity(dispatch, city, country) {
  const code = codeOf(country);
  const value = canonicalCity(city, code);
  if (belongsElsewhere(value, code)) return null;
  if (typeof window !== "undefined") storeCity(value, code);
  dispatch(setCityFor({ country: code, city: value }));
  return value;
}
