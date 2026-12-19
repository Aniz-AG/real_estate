// What the public may see of a listing. Every public API that returns
// listings passes them through here; admin APIs don't.
//
// Pure (no imports) so it can run anywhere. The settings come from
// lib/listingSettings.js on the server.

// Never sent to the public: internal flags the UI has no use for.
const ADMIN_ONLY_FIELDS = ["is_sample", "show_rera"];

// A RERA number is public only when the site shows them per listing (not
// "hidden" everywhere) and this listing's own switch is on. Anything else,
// including missing settings, hides it.
export function reraIsPublic(property, settings) {
  return (
    settings?.rera_mode === "per_property" &&
    property?.show_rera === true &&
    Boolean(property?.rera_number)
  );
}

// One listing → a plain object safe to send. Accepts Mongoose documents
// (serialised the same way res.json would) or plain objects.
export function toPublicProperty(property, settings) {
  if (!property || typeof property !== "object") return property;
  const out = typeof property.toJSON === "function" ? property.toJSON() : { ...property };
  if (!reraIsPublic(out, settings)) delete out.rera_number;
  for (const field of ADMIN_ONLY_FIELDS) delete out[field];
  return out;
}

export function toPublicProperties(list, settings) {
  return Array.isArray(list) ? list.map((p) => toPublicProperty(p, settings)) : [];
}
