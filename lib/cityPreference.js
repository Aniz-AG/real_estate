import { citiesFor } from "@/lib/countryCities";
import { COUNTRY_CODES, DEFAULT_COUNTRY, normalizeCountryCode } from "@/lib/countries";
import { setSelectedCity } from "@/redux/slices/propertySlice";

// The city the site is personalised for, and where it came from:
//   manual  — the visitor picked it (navbar, city index, a ?city= link)
//   profile — the city saved on the signed-in user's account
//   geo     — detected from the browser's location
// A manual pick is never overridden automatically; a fresh sign-in applies the
// account's city; detection only fills in when nothing else is known.
//
// One city is remembered per country, so switching to the UAE and back brings
// the India city back. India keeps the original keys, so cities saved before
// countries existed still apply.
const CITY_KEY = "selectedCity";
const SOURCE_KEY = "selectedCitySource";
const LEGACY_FALLBACK_KEY = "cityIsAutoFallback";

const codeOf = (country) => normalizeCountryCode(country) || DEFAULT_COUNTRY;
const keysFor = (country) => {
  const code = codeOf(country);
  return code === DEFAULT_COUNTRY
    ? { city: CITY_KEY, source: SOURCE_KEY }
    : { city: `${CITY_KEY}:${code}`, source: `${SOURCE_KEY}:${code}` };
};

// Free-text city names (profiles, reverse geocoding) → the canonical spelling
// used by listings and the city picker, or the trimmed input if unknown.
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
function belongsElsewhere(name, country) {
  const code = codeOf(country);
  if (!name || isKnownCity(name, code)) return false;
  return COUNTRY_CODES.some((other) => other !== code && isKnownCity(name, other));
}

export function readStoredCity(country = DEFAULT_COUNTRY) {
  if (typeof window === "undefined") return { city: "", source: null };
  const keys = keysFor(country);
  if (codeOf(country) === DEFAULT_COUNTRY) {
    // Older builds saved 'Jaipur' as a silent placeholder; it was never a choice.
    if (localStorage.getItem(LEGACY_FALLBACK_KEY) === "true") localStorage.removeItem(CITY_KEY);
    localStorage.removeItem(LEGACY_FALLBACK_KEY);
  }
  const city = localStorage.getItem(keys.city) || "";
  // An older sign-in could save the account's city under the country being
  // browsed (Delhi as the UAE city). Drop it.
  if (belongsElsewhere(city, country)) {
    localStorage.removeItem(keys.city);
    localStorage.removeItem(keys.source);
    return { city: "", source: null };
  }
  // Cities saved before sources were tracked may have come from detection, so
  // treat them as soft: an account city may replace them.
  const source = city ? localStorage.getItem(keys.source) || "geo" : null;
  return { city, source };
}

// Saves a city for a country without touching what's on screen (used when
// detection finds a city in a country the visitor isn't browsing).
export function storeCity(city, source, country) {
  if (typeof window === "undefined") return "";
  const value = canonicalCity(city, country);
  const keys = keysFor(country);
  if (belongsElsewhere(value, country)) return "";
  if (value) {
    localStorage.setItem(keys.city, value);
    localStorage.setItem(keys.source, source);
  } else {
    localStorage.removeItem(keys.city);
    localStorage.removeItem(keys.source);
  }
  return value;
}

// Remembers a city for the country being browsed (or `country`), and shows
// it if that is the country on screen. A city of another country is ignored.
export function rememberCity(dispatch, city, source = "manual", country) {
  dispatch((innerDispatch, getState) => {
    const browsing = codeOf(getState().property?.selectedCountry);
    const code = codeOf(country || browsing);
    const value = canonicalCity(city, code);
    if (belongsElsewhere(value, code)) return;
    storeCity(value, source, code);
    if (code === browsing) innerDispatch(setSelectedCity(value));
  });
}
