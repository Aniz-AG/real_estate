// getServerSideProps helpers for country URLs (Phase 4c). Import these only
// from getServerSideProps, so Next.js keeps them out of the browser bundle.
import * as cookie from "cookie";
import { DEFAULT_COUNTRY, normalizeCountryCode } from "@/lib/countries";
import { COUNTRY_COOKIE, COUNTRY_SOURCE_COOKIE } from "@/lib/countryPreference";
import { countryFromSlug, countryPath, splitCountryPath } from "@/lib/countryRoutes";
import { getActiveCountries } from "@/lib/activeCountries";

const first = (v) => (Array.isArray(v) ? v[0] : v);

// The query string of a request, minus some keys: "?a=1&b=2".
function queryString(query, omit = []) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query || {})) {
    if (omit.includes(key)) continue;
    for (const v of Array.isArray(value) ? value : [value]) if (v != null) params.append(key, v);
  }
  const s = params.toString();
  return s ? `?${s}` : "";
}

// For pages under pages/[cc]: checks the country in the URL, then runs the
// page's own getServerSideProps (if any) with ctx.country set. "/AE/browse"
// redirects to "/ae/browse"; an unknown prefix is a 404. A country switched
// off on /admin/countries sends its pages to the default country's
// (temporarily: it may be switched back on); its listings to that home page.
export function withCountryPage(inner) {
  return async (ctx) => {
    const slug = first(ctx.params?.cc);
    const country = countryFromSlug(slug);
    if (!country) {
      const upper = normalizeCountryCode(slug);
      if (upper) {
        const rest = ctx.resolvedUrl.replace(/^\/[^/?#]+/, "");
        return { redirect: { destination: `/${upper.toLowerCase()}${rest}`, permanent: true } };
      }
      return { notFound: true };
    }
    if (country !== DEFAULT_COUNTRY) {
      const active = await getActiveCountries();
      if (!active.some((c) => c.code === country)) {
        // Without the query: its city and budget belong to the other country.
        const path = splitCountryPath(ctx.resolvedUrl).path.split(/[?#]/)[0];
        const page = path.startsWith("/property/") ? "/" : path;
        return { redirect: { destination: countryPath(DEFAULT_COUNTRY, page), permanent: false } };
      }
    }
    const result = inner ? await inner({ ...ctx, country }) : { props: {} };
    if (result && "props" in result) {
      return { ...result, props: { ...result.props, pageCountry: country } };
    }
    return result;
  };
}

// The country an unprefixed URL should go to: a ?country= link, else the
// visitor's saved country, else the default (isDefault: nobody chose it).
export function requestCountry(ctx) {
  const fromQuery = normalizeCountryCode(first(ctx.query?.country));
  if (fromQuery) return fromQuery;
  const cookies = cookie.parse(ctx.req?.headers?.cookie || "");
  return normalizeCountryCode(cookies[COUNTRY_COOKIE]) || DEFAULT_COUNTRY;
}

const ONE_YEAR = 60 * 60 * 24 * 365;

// A first visit (no saved country, no ?country=) goes to the default country.
// Saved as "default", not as a pick, so the page in that country doesn't
// count it as the visitor's choice: the account's country and the "you seem
// to be in ..." banner can still apply (see _app.js).
function saveDefaultCountry(ctx, country) {
  const cookies = cookie.parse(ctx.req?.headers?.cookie || "");
  if (normalizeCountryCode(first(ctx.query?.country)) || normalizeCountryCode(cookies[COUNTRY_COOKIE])) return;
  const secure = ctx.req?.headers?.["x-forwarded-proto"] === "https" || ctx.req?.connection?.encrypted;
  const opts = { path: "/", maxAge: ONE_YEAR, sameSite: "lax", secure: Boolean(secure) };
  ctx.res?.setHeader("Set-Cookie", [
    cookie.serialize(COUNTRY_COOKIE, country, opts),
    cookie.serialize(COUNTRY_SOURCE_COOKIE, "default", opts),
  ]);
}

// getServerSideProps for an old unprefixed page (/browse): sends the visitor
// to the same page in their country, keeping the query. Temporary (307): the
// answer depends on the visitor's cookie, and browsers keep permanent ones.
export function redirectToCountryPage(path) {
  return async (ctx) => {
    const country = requestCountry(ctx);
    saveDefaultCountry(ctx, country);
    const destination = countryPath(country, path) + queryString(ctx.query, ["country"]);
    return { redirect: { destination, permanent: false } };
  };
}
