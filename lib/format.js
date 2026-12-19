// Display formatting shared by cards, detail pages and search UI.
// Prices and areas follow the listing's own country (`property.country`),
// whatever country the visitor is browsing; missing means India.
import { formatLabel } from "@/lib/utils";
import { formatMoney, formatNumber, formatRateAmount } from "@/lib/money";
import { PRICE_UNIT_LABELS } from "@/lib/constants";

// "₹1.85 Cr", "₹62 Lac", "₹45,000". Trailing ".00" dropped so prices read cleanly.
export function formatINR(value) {
  return formatMoney(value, "IN");
}

// price_text is a free-text admin override ("₹85 Lac onwards"). Some records
// hold junk like "Price" — only trust it when it actually contains a number.
export function displayPrice(property) {
  if (!property) return "Price on request";
  const text = (property.price_text || "").trim();
  if (text && /\d/.test(text)) return text;
  const min = formatMoney(property.price, property.country);
  const max = formatMoney(property.price_max, property.country);
  if (min && max && Number(property.price_max) > Number(property.price)) return `${min} – ${max}`;
  return min || "Price on request";
}

// The price per unit, or null when there isn't one.
//   formatRate(p)                    → "₹9,500/Sq. Ft." (the listing's unit, else "sq.ft")
//   formatRate(p, { unit: "sq.ft" }) → "₹9,500/sq.ft"   (a fixed unit label)
//   formatRate(p, { unit: null })    → "₹9,500"         (amount only)
export function formatRate(property, { unit } = {}) {
  if (!(Number(property?.price_per_sqft) > 0)) return null;
  const amount = formatRateAmount(property.price_per_sqft, property.country);
  if (unit === null) return amount;
  return `${amount}/${unit || PRICE_UNIT_LABELS[property.price_unit] || "sq.ft"}`;
}

// "1,850 sq.ft" in the listing's country's number grouping.
export function formatSqft(value, country) {
  const n = Number(value);
  return n > 0 ? `${formatNumber(n, country)} sq.ft` : null;
}

// "1 Property" / "5 Properties"
export function pluralize(count, singular, plural) {
  const n = Number(count) || 0;
  return `${n.toLocaleString("en-IN")} ${n === 1 ? singular : plural || `${singular}s`}`;
}

export function usageLabel(usage) {
  if (usage === "rent") return "Rent";
  if (usage === "lease") return "Lease";
  return "Sale";
}

// "3 BHK Residential House"
export function propertyHeadline(p) {
  if (!p) return "";
  if (p.title && p.title.trim()) return p.title.trim();
  if (p.project_name && p.project_name.trim()) return p.project_name.trim();
  const type = formatLabel(p.property_type) || "Property";
  return [p.bhk_type, type].filter(Boolean).join(" ");
}

// "Viman Nagar, Pune"
export function propertyLocation(p) {
  const a = p?.address || {};
  return [a.locality, a.city].filter(Boolean).join(", ") || a.city || "";
}

export function possessionLabel(status) {
  if (status === "ready_to_move") return "Ready to Move";
  if (status === "under_construction") return "Under Construction";
  return status ? formatLabel(status) : "";
}

// Area: prefer covered (super built-up), fall back to square_feet.
export function propertyArea(p) {
  return formatSqft(Number(p?.covered_area) || Number(p?.square_feet), p?.country);
}
