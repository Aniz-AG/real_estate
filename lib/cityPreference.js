import { INDIA_CITIES } from "@/lib/indiaCities";
import { setSelectedCity } from "@/redux/slices/propertySlice";

// The city the site is personalised for, and where it came from:
//   manual  — the visitor picked it (navbar, city index, a ?city= link)
//   profile — the city saved on the signed-in user's account
//   geo     — detected from the browser's location
// A manual pick is never overridden automatically; a fresh sign-in applies the
// account's city; detection only fills in when nothing else is known.
const CITY_KEY = "selectedCity";
const SOURCE_KEY = "selectedCitySource";
const LEGACY_FALLBACK_KEY = "cityIsAutoFallback";

// Free-text city names (profiles, reverse geocoding) → the canonical spelling
// used by listings and the city picker, or the trimmed input if unknown.
export function canonicalCity(name) {
  const value = typeof name === "string" ? name.trim() : "";
  if (!value) return "";
  const match = INDIA_CITIES.find((c) => c.name.toLowerCase() === value.toLowerCase());
  return match ? match.name : value;
}

export function readStoredCity() {
  if (typeof window === "undefined") return { city: "", source: null };
  // Older builds saved 'Jaipur' as a silent placeholder; it was never a choice.
  if (localStorage.getItem(LEGACY_FALLBACK_KEY) === "true") localStorage.removeItem(CITY_KEY);
  localStorage.removeItem(LEGACY_FALLBACK_KEY);
  const city = localStorage.getItem(CITY_KEY) || "";
  // Cities saved before sources were tracked may have come from detection, so
  // treat them as soft: an account city may replace them.
  const source = city ? localStorage.getItem(SOURCE_KEY) || "geo" : null;
  return { city, source };
}

export function rememberCity(dispatch, city, source = "manual") {
  const value = canonicalCity(city);
  dispatch(setSelectedCity(value));
  if (typeof window === "undefined") return;
  if (value) {
    localStorage.setItem(CITY_KEY, value);
    localStorage.setItem(SOURCE_KEY, source);
  } else {
    localStorage.removeItem(CITY_KEY);
    localStorage.removeItem(SOURCE_KEY);
  }
  localStorage.removeItem(LEGACY_FALLBACK_KEY);
}
