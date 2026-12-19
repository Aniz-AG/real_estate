// Browser-safe: which country the visitor is browsing, and how we know.
//
// The choice lives in cookies, not localStorage, so server-rendered pages and
// API routes see it too (lib/requestCountry.js reads the same cookie).
//   vsk_country      the country code ("IN", "AE")
//   vsk_country_src  where it came from:
//                      manual  — the visitor picked it (switcher, banner, ?country= link)
//                      profile — the signed-in account's country
// Detection (CDN header, timezone, location) never writes a cookie: it only
// offers a switch in a banner. A manual pick is never overridden.
import { COUNTRY_DEFAULTS, DEFAULT_COUNTRY, normalizeCountryCode } from "@/lib/countries";

export const COUNTRY_COOKIE = "vsk_country";
export const COUNTRY_SOURCE_COOKIE = "vsk_country_src";
const SOURCES = new Set(["manual", "profile"]);
const ONE_YEAR = 60 * 60 * 24 * 365;
const BANNER_DISMISSED_KEY = "countryBannerDismissed";

function readCookie(name) {
  if (typeof document === "undefined") return "";
  const prefix = `${name}=`;
  const part = document.cookie.split("; ").find((p) => p.startsWith(prefix));
  if (!part) return "";
  try {
    return decodeURIComponent(part.slice(prefix.length));
  } catch {
    return "";
  }
}

function writeCookie(name, value) {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${ONE_YEAR}; SameSite=Lax${secure}`;
}

// { country, source } from the cookies; country is null when none is saved.
export function readCountryPreference() {
  const country = normalizeCountryCode(readCookie(COUNTRY_COOKIE));
  if (!country) return { country: null, source: null };
  const source = readCookie(COUNTRY_SOURCE_COOKIE);
  // A country saved without a source can only have come from a pick.
  return { country, source: SOURCES.has(source) ? source : "manual" };
}

// Saves the country; returns true only if the browser kept the cookie, so
// callers never reload in a loop when cookies are blocked.
export function saveCountryPreference(code, source = "manual") {
  const country = normalizeCountryCode(code);
  if (!country || typeof document === "undefined") return false;
  writeCookie(COUNTRY_COOKIE, country);
  writeCookie(COUNTRY_SOURCE_COOKIE, SOURCES.has(source) ? source : "manual");
  return readCookie(COUNTRY_COOKIE) === country;
}

// The browser's timezone → the active country that lists it, or null.
// Needs no permission prompt and no network call.
export function countryFromTimezone(countries = Object.values(COUNTRY_DEFAULTS)) {
  let tz = "";
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  } catch {
    return null;
  }
  if (!tz) return null;
  const match = countries.find((c) => Array.isArray(c.timezones) && c.timezones.includes(tz));
  return match ? match.code : null;
}

// "Not now" on the banner lasts for the browser session only.
export function bannerDismissed() {
  if (typeof window === "undefined") return true;
  try {
    return sessionStorage.getItem(BANNER_DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

export function dismissBanner() {
  try {
    sessionStorage.setItem(BANNER_DISMISSED_KEY, "1");
  } catch {
    // Private mode: the banner simply shows again next page load.
  }
}

// Query parameters that only make sense in the country being left.
const COUNTRY_BOUND_PARAMS = ["country", "city", "locality", "minPrice", "maxPrice", "page"];

// Saves a manual pick and reloads the page in that country. A full reload
// (rather than client-side state) means every server-rendered section and
// every cached fetch is redone for the new country.
export function switchCountry(code) {
  const country = normalizeCountryCode(code) || DEFAULT_COUNTRY;
  const saved = saveCountryPreference(country, "manual");
  const url = new URL(window.location.href);
  const params = url.pathname === "/browse" ? COUNTRY_BOUND_PARAMS : ["country"];
  params.forEach((p) => url.searchParams.delete(p));
  // Cookies blocked: carry the country in the URL instead.
  if (!saved) url.searchParams.set("country", country);
  window.location.assign(url.toString());
}
