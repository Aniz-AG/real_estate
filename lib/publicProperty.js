// What the public may see of a listing. Every public API that returns
// listings passes them through here; admin APIs don't.
//
// Pure (no imports) so it can run anywhere. The settings come from
// lib/listingSettings.js on the server.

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

// Sample (demo) listings reach the public only while Settings shows them.
// Public queries filter them out themselves; this is the safety net.
export function sampleIsHidden(property, settings) {
  return property?.is_sample === true && !settings?.show_sample_listings;
}

// One listing → a plain object safe to send. Accepts Mongoose documents
// (serialised the same way res.json would) or plain objects.
// - rera_number only when reraIsPublic; show_rera never.
// - is_sample never: a shown sample looks like any other listing (the
//   owner's choice while the site is in preview; admins still see the flag).
export function toPublicProperty(property, settings) {
  if (!property || typeof property !== "object") return property;
  const out = typeof property.toJSON === "function" ? property.toJSON() : { ...property };
  if (!reraIsPublic(out, settings)) delete out.rera_number;
  delete out.show_rera;
  delete out.is_sample;
  return out;
}

// A list → the public form, without any sample that is hidden.
export function toPublicProperties(list, settings) {
  return Array.isArray(list)
    ? list.filter((p) => !sampleIsHidden(p, settings)).map((p) => toPublicProperty(p, settings))
    : [];
}
