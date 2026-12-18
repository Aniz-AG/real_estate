// Client-side shared fetch for /api/settings. Footer, Contact and Home all need
// it and Footer remounts on every navigation, so reuse one in-flight/recent
// request instead of hitting the API once per component per page view.
const TTL_MS = 60 * 1000;

// Real office details: shown until /api/settings answers, or if it fails.
export const OFFICE_DEFAULTS = {
  address_line:
    "E-SF14, Second Floor, R-Tech Capital Highstreet Mall, Main Mahal Road, Jagatpura",
  city: "Jaipur",
  state: "Rajasthan",
  pincode: "302017",
  phone: "7266006663",
  email: "connect@vskholdings.in",
  social: {},
};

export const officeAddress = (s = OFFICE_DEFAULTS) =>
  [s.address_line, s.city, s.state, s.pincode].filter(Boolean).join(", ");
let cached = null; // { at, promise }

export function fetchSiteSettings() {
  const now = Date.now();
  if (cached && now - cached.at < TTL_MS) return cached.promise;

  const promise = fetch("/api/settings")
    .then((res) => res.json())
    .then((data) => (data?.success && data.settings ? data.settings : null))
    .catch(() => {
      cached = null; // don't cache failures
      return null;
    });
  cached = { at: now, promise };
  return promise;
}
