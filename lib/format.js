// Display formatting shared by cards, detail pages and search UI.
import { formatLabel } from "@/lib/utils";

// "₹1.85 Cr", "₹62 Lac", "₹45,000". Trailing ".00" dropped so prices read cleanly.
export function formatINR(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  const trim = (x) => x.toFixed(2).replace(/\.?0+$/, "");
  if (n >= 1e7) return `₹${trim(n / 1e7)} Cr`;
  if (n >= 1e5) return `₹${trim(n / 1e5)} Lac`;
  return `₹${n.toLocaleString("en-IN")}`;
}

// price_text is a free-text admin override ("₹85 Lac onwards"). Some records
// hold junk like "Price" — only trust it when it actually contains a number.
export function displayPrice(property) {
  if (!property) return "Price on request";
  const text = (property.price_text || "").trim();
  if (text && /\d/.test(text)) return text;
  const min = formatINR(property.price);
  const max = formatINR(property.price_max);
  if (min && max && Number(property.price_max) > Number(property.price)) return `${min} – ${max}`;
  return min || "Price on request";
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
  const v = Number(p?.covered_area) || Number(p?.square_feet);
  return v > 0 ? `${v.toLocaleString("en-IN")} sq.ft` : null;
}
