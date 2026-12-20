// Country URLs (Phase 4c): the country pages live under a lowercase country
// prefix, /in/... and /ae/..., so each country has its own URLs for search
// engines, shared links and caching. Everything else (about, login, admin,
// builders, the International page, api) has no prefix.
//
// Browser-safe: imports only lib/countries.js.
import { COUNTRY_CODES, DEFAULT_COUNTRY, normalizeCountryCode } from "@/lib/countries";

// Pages that exist once per country, under /<cc>. Property pages too
// (/<cc>/property/<id>), but a listing belongs to one country only.
export const COUNTRY_PAGES = ["/", "/browse", "/new-projects", "/area-converter"];

// "AE" → "ae"; unknown → the default country's slug.
export const countrySlug = (code) => (normalizeCountryCode(code) || DEFAULT_COUNTRY).toLowerCase();

// "ae" → "AE"; only an exact lowercase known slug counts ("AE" and "xx" don't).
export function countryFromSlug(slug) {
  const s = typeof slug === "string" ? slug : "";
  const code = normalizeCountryCode(s);
  return code && s === code.toLowerCase() ? code : null;
}

// countryPath("AE", "/browse?city=Dubai") → "/ae/browse?city=Dubai"; "/" → "/ae".
export function countryPath(code, path = "/") {
  const p = !path || path === "/" ? "" : path.startsWith("/") ? path : `/${path}`;
  // A bare query on the home page: "/?x=1" → "/ae?x=1".
  return `/${countrySlug(code)}${p.startsWith("/?") ? p.slice(1) : p}`;
}

// A listing's own URL. Without a known country it falls back to the
// unprefixed /property/<id>, which redirects to the right country.
export function propertyPath(property) {
  const id = property?._id || property?.id || property;
  const code = normalizeCountryCode(property?.country);
  return code ? countryPath(code, `/property/${id}`) : `/property/${id}`;
}

// "/ae/browse?x=1" → { country: "AE", path: "/browse?x=1" }; anything else →
// { country: null, path }.
export function splitCountryPath(asPath = "/") {
  const m = String(asPath).match(/^\/([a-z]{2})(?=\/|\?|#|$)(.*)$/);
  const country = m ? countryFromSlug(m[1]) : null;
  if (!country) return { country: null, path: asPath || "/" };
  const rest = m[2] || "";
  return { country, path: rest === "" || rest.startsWith("?") || rest.startsWith("#") ? `/${rest}` : rest };
}

// Whether a site path is a country page ("/browse?x", "/property/1", "/").
export function isCountryPagePath(href) {
  if (typeof href !== "string" || !href.startsWith("/") || href.startsWith("//")) return false;
  const p = href.split(/[?#]/)[0];
  return COUNTRY_PAGES.includes(p) || p.startsWith("/property/");
}

// Puts a country page link in a country; any other link is left alone.
// localizeHref("AE", "/browse?x") → "/ae/browse?x"; ("AE", "/about") → "/about".
export function localizeHref(code, href) {
  return isCountryPagePath(href) ? countryPath(code, href) : href;
}

// Every country slug, for alternates and sitemaps.
export const COUNTRY_SLUGS = COUNTRY_CODES.map((c) => c.toLowerCase());
