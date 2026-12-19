import { normalizeCountryCode } from "@/lib/countries";

// The visitor's country as the CDN or host reports it, if it does. Only a
// hint for the "You seem to be in…" banner; never trusted for anything else.
// Answers { country: null } when no such header arrives (the browser then
// falls back to its timezone). Request headers are never echoed back.
const COUNTRY_HEADERS = [
  "cf-ipcountry",
  "x-hcdn-country",
  "x-hcdn-country-code",
  "x-country-code",
  "x-geo-country",
  "x-vercel-ip-country",
  "cloudfront-viewer-country",
];

export default function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ success: false, message: "Method not allowed" });
  }
  let country = null;
  for (const name of COUNTRY_HEADERS) {
    const value = req.headers[name];
    if (typeof value === "string" && value.trim()) {
      // Known codes only: "IN", "AE". Any other country reads as null.
      country = normalizeCountryCode(value);
      if (country) break;
    }
  }
  // Varies per visitor: never let a shared cache keep one visitor's answer.
  res.setHeader("Cache-Control", "private, no-store");
  return res.status(200).json({ success: true, country });
}
