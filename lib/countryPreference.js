// Browser-safe: which country the visitor is browsing, and how we know.
//
// The choice lives in cookies, not localStorage, so server-rendered pages and
// API routes see it too (lib/requestCountry.js reads the same cookie).
//   vsk_country      the country code ("IN", "AE")
//   vsk_country_src  where it came from:
//                      manual  — the visitor picked it (switcher, banner, ?country= link)
//                      profile — the signed-in account's country
//                      default — nobody chose: a first visit to an unprefixed
//                                page went to the default country's URL, or
//                                the device's country (timezone) replaced it
// Detection only moves a "default" visitor (signed out) to the device's
// country; otherwise it offers a switch in a banner. A manual pick is never
// overridden.
import { COUNTRY_DEFAULTS, DEFAULT_COUNTRY, normalizeCountryCode } from "@/lib/countries";
import { countryPath, splitCountryPath } from "@/lib/countryRoutes";

export const COUNTRY_COOKIE = "vsk_country";
export const COUNTRY_SOURCE_COOKIE = "vsk_country_src";
export const COUNTRY_SOURCES = ["manual", "profile", "default"];
const SOURCES = new Set(COUNTRY_SOURCES);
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

// Saves a manual pick and opens the page in that country. A full page load
// (rather than client-side state) means every server-rendered section and
// every cached fetch is redone for the new country.
//
// On a country page (/in/browse) the same page opens under the new prefix
// (/ae/browse); a listing belongs to one country, so from a listing it is the
// new country's home page. Other pages reload with the new pick saved.
export function switchCountry(code, source = "manual") {
  const country = normalizeCountryCode(code) || DEFAULT_COUNTRY;
  const saved = saveCountryPreference(country, source);
  const url = new URL(window.location.href);
  const { country: urlCountry, path } = splitCountryPath(url.pathname);
  const page = urlCountry ? (path.startsWith("/property/") ? "/" : path) : url.pathname;
  const params = page === "/browse" ? COUNTRY_BOUND_PARAMS : ["country"];
  params.forEach((p) => url.searchParams.delete(p));
  if (urlCountry) {
    url.pathname = countryPath(country, page);
    if (page === "/") url.search = "";
  } else if (!saved) {
    // Cookies blocked: carry the country in the URL instead.
    url.searchParams.set("country", country);
  }
  url.hash = "";
  window.location.assign(url.toString());
}
