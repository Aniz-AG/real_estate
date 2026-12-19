// Prices in a listing's own currency. A listing's prices are plain numbers in
// the currency of its country (docs/REVAMP_PLAN.md §1.3), so every formatter
// here takes the country code; anything unknown or missing is India.
//
// Browser-safe: imports nothing but lib/countries.js, which imports nothing.
import { resolveCountry } from "@/lib/countries";

// Drops a trailing ".00" / "0": 1.50 → "1.5", 2.00 → "2".
const trim = (x) => x.toFixed(2).replace(/\.?0+$/, "");

// "AED" is followed by a space; a symbol such as "₹" is not.
const prefix = (symbol) => (/^[A-Za-z]+$/.test(symbol) ? `${symbol} ` : symbol);

// Short form for cards and lists.
//   indian:  "₹1.85 Cr", "₹62 Lac", "₹45,000"   (exactly lib/format.js formatINR)
//   compact: "AED 1.85M", "AED 850K", "AED 950"
// Returns null for anything that isn't a positive number.
export function formatMoney(value, countryCode) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  const { currency } = resolveCountry(countryCode);
  const p = prefix(currency.symbol);
  if (currency.style === "compact") {
    if (n >= 1e9) return `${p}${trim(n / 1e9)}B`;
    if (n >= 1e6) return `${p}${trim(n / 1e6)}M`;
    if (n >= 1e3) return `${p}${trim(n / 1e3)}K`;
    return `${p}${n.toLocaleString(currency.locale)}`;
  }
  if (n >= 1e7) return `${p}${trim(n / 1e7)} Cr`;
  if (n >= 1e5) return `${p}${trim(n / 1e5)} Lac`;
  return `${p}${n.toLocaleString(currency.locale)}`;
}

// A whole number with the currency, no abbreviation: "₹45,00,000",
// "AED 4,500,000". Used where the exact figure matters (admin, rates).
export function formatMoneyFull(value, countryCode) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "";
  const { currency } = resolveCountry(countryCode);
  return new Intl.NumberFormat(currency.locale, {
    style: "currency",
    currency: currency.code,
    maximumFractionDigits: 0,
  }).format(n);
}

// "₹9,500" / "AED 1,450": the symbol and a grouped number, as rates are shown.
export function formatRateAmount(value, countryCode) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "";
  const { currency } = resolveCountry(countryCode);
  return `${prefix(currency.symbol)}${n.toLocaleString(currency.locale)}`;
}

// Number grouping for the country: 1,00,000 in India, 100,000 in the UAE.
export function formatNumber(value, countryCode, options) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "";
  return n.toLocaleString(resolveCountry(countryCode).currency.locale, options);
}
