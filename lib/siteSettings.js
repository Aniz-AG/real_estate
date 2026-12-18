// Client-side shared fetch for /api/settings. Footer, Contact and Home all need
// it and Footer remounts on every navigation, so reuse one in-flight/recent
// request instead of hitting the API once per component per page view.
const TTL_MS = 60 * 1000;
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
