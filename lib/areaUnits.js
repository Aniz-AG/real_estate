// Indian and international land units, as square feet per unit.
// Shared by the Area Converter page and the property detail converter.
export const ALL_UNITS = [
  { label: "Acre", value: "acre", sqft: 43560 },
  { label: "Bigha", value: "bigha", sqft: 27225 },
  { label: "Biswa", value: "biswa", sqft: 1361.25 },
  { label: "Biswa Kacha", value: "biswakacha", sqft: 2722.5 },
  { label: "Cent", value: "cent", sqft: 435.6 },
  { label: "Chatak", value: "chatak", sqft: 45 },
  { label: "Decimal", value: "decimal", sqft: 435.6 },
  { label: "Dhur", value: "dhur", sqft: 68.06 },
  { label: "Gaj", value: "gaj", sqft: 9 },
  { label: "Ground", value: "ground", sqft: 2400 },
  { label: "Guntha", value: "guntha", sqft: 1089 },
  { label: "Hectare", value: "hectare", sqft: 107639 },
  { label: "Kanal", value: "kanal", sqft: 5445 },
  { label: "Katha", value: "katha", sqft: 1361.25 },
  { label: "Killa", value: "killa", sqft: 43560 },
  { label: "Lessa", value: "lessa", sqft: 144 },
  { label: "Marla", value: "marla", sqft: 272.25 },
  { label: "Murabba", value: "murabba", sqft: 1089000 },
  { label: "Pura", value: "pura", sqft: 108900 },
  { label: "Square Centimeter", value: "sqcm", sqft: 0.00107639 },
  { label: "Square Feet", value: "sqft", sqft: 1 },
  { label: "Square Inch", value: "sqin", sqft: 0.00694444 },
  { label: "Square Karam", value: "sqkaram", sqft: 30.25 },
  { label: "Square Kilometer", value: "sqkm", sqft: 10763910.4 },
  { label: "Square Meter", value: "sqm", sqft: 10.7639 },
  { label: "Square Mile", value: "sqmi", sqft: 27878400 },
  { label: "Square Yard", value: "sqyd", sqft: 9 },
];

// `locale` sets the digit grouping: "en-IN" gives 1,00,000; "en-AE" 100,000.
export const formatAreaValue = (value, maxDigits = 4, locale = "en-IN") => {
  if (!Number.isFinite(value)) return "-";
  // Tiny results (1,000 sq ft in square miles) would round to "0": keep
  // three significant digits instead.
  const abs = Math.abs(value);
  if (abs > 0 && abs < 10 ** -maxDigits) {
    return value.toLocaleString(locale, { maximumSignificantDigits: 3 });
  }
  return value.toLocaleString(locale, { maximumFractionDigits: maxDigits });
};

// What each country's converters open with. India keeps today's choices;
// the UAE works in square feet and square metres.
//   to:       the converters' default "to" unit
//   quick:    the at-a-glance grid on the property page
//   popular:  the quick-pick chips on the Area Converter page
//   compare:  the one-line comparison on the property page
//   locale:   digit grouping for the numbers
export const AREA_DEFAULTS = {
  IN: {
    to: "acre",
    quick: ["sqyd", "sqm", "biswa", "acre", "bigha", "guntha"],
    popular: ["bigha", "acre", "hectare", "biswa", "guntha", "sqyd"],
    compare: { unit: "sqyd", label: "sq.yd (gaj)" },
    blurb: "Convert between sq.ft, gaj, bigha, acre and more.",
    locale: "en-IN",
  },
  AE: {
    to: "sqm",
    quick: ["sqm", "sqyd", "acre", "hectare"],
    popular: ["sqm", "sqyd", "acre", "hectare"],
    compare: { unit: "sqm", label: "sq.m" },
    blurb: "Convert between sq.ft, sq.m, acres and more.",
    locale: "en-AE",
  },
};

export const areaDefaults = (country) => AREA_DEFAULTS[country] || AREA_DEFAULTS.IN;
