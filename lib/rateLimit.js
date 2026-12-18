// Minimal in-process fixed-window rate limiter (per Node process, like lib/cache.js).
// Good enough to stop OTP spam / brute force on a single-instance deployment;
// swap the store for Redis if the app is ever scaled horizontally.
const buckets = new Map();

export function getClientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  const first = Array.isArray(fwd) ? fwd[0] : fwd;
  return (first ? first.split(",")[0].trim() : req.socket?.remoteAddress) || "unknown";
}

// Returns true if the call is allowed, false if the limit is exceeded.
export function rateLimit(key, { limit, windowMs }) {
  const now = Date.now();

  if (buckets.size > 5000) {
    for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
  }

  const entry = buckets.get(key);
  if (!entry || entry.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}

export function tooMany(res, message = "Too many requests. Please try again later.") {
  res.setHeader("Retry-After", "600");
  return res.status(429).json({ success: false, message });
}
