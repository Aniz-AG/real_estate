// Input hardening for API routes.
//
// req.body / req.query values can be objects ({ "$ne": null }) or arrays, not
// just strings. Passed straight into a Mongo filter they become query
// operators (NoSQL injection); passed into new RegExp() they become
// attacker-controlled patterns (ReDoS / crashes). Coerce before use.

// A plain string, or "" for anything else (objects, arrays, undefined).
export const asString = (value) =>
  typeof value === "string" ? value : typeof value === "number" ? String(value) : "";

// Escape a value for literal use inside a RegExp.
export const escapeRegExp = (value) =>
  asString(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Case-insensitive regex matching the literal value (optionally the whole field).
export const literalRegExp = (value, { exact = false } = {}) => {
  const escaped = escapeRegExp(value);
  return new RegExp(exact ? `^${escaped}$` : escaped, "i");
};

export const isPhone = (value) => typeof value === "string" && /^\d{10}$/.test(value);
export const isOtp = (value) => typeof value === "string" && /^\d{6}$/.test(value);
