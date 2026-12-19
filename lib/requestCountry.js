// Server-only: which country a public API request is for.
// Order: ?country= (or a "country" field in a JSON body) → the vsk_country
// cookie → India. Unknown codes are ignored, never trusted.
import * as cookie from "cookie";
import { DEFAULT_COUNTRY, normalizeCountryCode } from "@/lib/countries";
import { COUNTRY_COOKIE } from "@/lib/countryPreference";

export { COUNTRY_COOKIE };

const first = (v) => (Array.isArray(v) ? v[0] : v);

export function countryFromRequest(req) {
  const fromQuery = normalizeCountryCode(first(req.query?.country));
  if (fromQuery) return fromQuery;
  const body = req.body && typeof req.body === "object" ? req.body : null;
  const fromBody = normalizeCountryCode(first(body?.country));
  if (fromBody) return fromBody;
  const cookies = cookie.parse(req.headers?.cookie || "");
  return normalizeCountryCode(cookies[COUNTRY_COOKIE]) || DEFAULT_COUNTRY;
}
