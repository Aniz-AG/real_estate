// Code-level defaults for the countries the site serves.
//
// The `countries` collection (models/countryModel.js) is the source of truth
// once it is seeded; these defaults are what the backfill seeds it with, and
// what the site falls back to if the database can't be read. Keep this file
// free of imports so it can be used in the browser, on the server and in
// Node scripts alike.
//
// Codes are ISO 3166-1 alpha-2. The UAE is "AE" internally and "UAE" on screen.

export const DEFAULT_COUNTRY = "IN";

export const COUNTRY_DEFAULTS = {
  IN: {
    code: "IN",
    name: "India",
    short_name: "India",
    is_active: true,
    is_default: true,
    sort_order: 0,
    currency: { code: "INR", symbol: "₹", locale: "en-IN", style: "indian" },
    // Same steps as the home search's budget lists today.
    budget_steps: {
      min: [500000, 1000000, 2000000, 3000000, 4000000, 5000000, 6000000, 7000000, 8000000, 9000000, 10000000],
      max: [1000000, 2000000, 3000000, 5000000, 7500000, 10000000, 15000000, 20000000, 30000000, 50000000],
    },
    area_units: ["sqft", "sqyd", "sqm", "acre", "katha", "bigha", "marla", "cent"],
    default_area_unit: "sqft",
    region_label: "State",
    postal_code: { label: "Pincode", pattern: "^\\d{6}$", required: true },
    phone: { dial_code: "+91", national_length: [10] },
    timezones: ["Asia/Kolkata", "Asia/Calcutta"],
    regulatory: { label: "RERA", number_label: "RERA no." },
    hero: { mode: "property_photo" },
  },
  AE: {
    code: "AE",
    name: "United Arab Emirates",
    short_name: "UAE",
    // On since Phase 4 (the switcher lists active countries). The countries
    // collection's own flag wins once that document exists.
    is_active: true,
    is_default: false,
    sort_order: 1,
    currency: { code: "AED", symbol: "AED", locale: "en-AE", style: "compact" },
    budget_steps: {
      min: [500000, 750000, 1000000, 1500000, 2000000, 3000000, 5000000, 10000000],
      max: [750000, 1000000, 1500000, 2000000, 3000000, 5000000, 10000000, 20000000, 50000000],
    },
    area_units: ["sqft", "sqm"],
    default_area_unit: "sqft",
    region_label: "Emirate",
    // The UAE has no postal codes.
    postal_code: { label: "Postal code", pattern: "", required: false },
    phone: { dial_code: "+971", national_length: [9] },
    timezones: ["Asia/Dubai"],
    // Placeholder wording until the client confirms it.
    regulatory: { label: "RERA", number_label: "Permit no." },
    hero: { mode: "property_photo" },
  },
};

export const COUNTRY_CODES = Object.keys(COUNTRY_DEFAULTS);

// "ae", " AE " → "AE"; anything that isn't a known code → null.
export function normalizeCountryCode(code) {
  const c = String(code ?? "").trim().toUpperCase();
  return Object.prototype.hasOwnProperty.call(COUNTRY_DEFAULTS, c) ? c : null;
}

// The defaults for a known code, or null.
export function getCountry(code) {
  const c = normalizeCountryCode(code);
  return c ? COUNTRY_DEFAULTS[c] : null;
}

// The defaults for a known code, or the default country's.
export function resolveCountry(code) {
  return getCountry(code) || COUNTRY_DEFAULTS[DEFAULT_COUNTRY];
}

// The country as it reads inside a sentence: "in India", "in the UAE".
export function countryPlace(code) {
  const c = resolveCountry(code);
  return c.code === "AE" ? "the UAE" : c.short_name;
}

// Mongo filter for listings of one country. Until the contract step (see
// docs/REVAMP_PLAN.md §1.1) India also matches documents with no `country`,
// so a partial backfill can never hide a listing. `null` in $in matches both
// a missing field and an explicit null.
export function countryFilter(code) {
  const c = normalizeCountryCode(code) || DEFAULT_COUNTRY;
  return c === DEFAULT_COUNTRY ? { country: { $in: [c, null] } } : { country: c };
}

// Postal-code rules for a listing's country. Unknown codes get no rule rather
// than India's, so a country added later in the database isn't held to 6 digits.
export function postalCodeRules(code) {
  const c = code == null || code === "" ? DEFAULT_COUNTRY : code;
  return getCountry(c)?.postal_code || { label: "Postal code", pattern: "", required: false };
}
