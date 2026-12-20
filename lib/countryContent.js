// Words about each country for the "Explore International" page.
//
// Approved by the owner as written (2026-12-20) and saved into the database
// (countries.content) by scripts/migrations/2026-12-country-content.mjs. The
// database is now the source: edit on /admin/countries. This file is only the
// fallback for a country with nothing saved (or if the database is down).
// Keep every fact general and true everywhere in the country, or name the
// emirate or state it applies to.
//
// Browser-safe: no imports.

export const COUNTRY_CONTENT = {
  IN: {
    tagline: "Homes and new projects across India's growing cities.",
    intro:
      "Ready-to-move flats, villas, plots and new launches in India's metros and fast-growing cities, priced in rupees and checked before they go live.",
    facts: [
      { label: "Currency", value: "Indian rupee (₹), shown in Lac and Cr" },
      {
        label: "Regulator",
        value: "Most new projects must be registered with their state's RERA authority before they are sold.",
      },
      {
        label: "Who can buy",
        value: "Residents, NRIs and OCIs can buy homes and commercial property. Farmland is restricted for NRIs.",
      },
      { label: "Area units", value: "Square feet everywhere, plus local units such as Gaj, Bigha and Marla." },
    ],
    cta: "Explore India",
  },
  AE: {
    tagline: "Freehold homes in Dubai, Abu Dhabi and across the Emirates.",
    intro:
      "Apartments, villas and off-plan projects in the UAE's best-known communities, priced in dirhams.",
    facts: [
      { label: "Currency", value: "UAE dirham (AED)" },
      {
        label: "Who can buy",
        value: "Foreign nationals can own freehold property in designated areas, such as Dubai Marina and Palm Jumeirah.",
      },
      {
        label: "Residency",
        value: "Property worth AED 2 million or more can qualify the owner for a 10-year Golden Visa (conditions apply).",
      },
      {
        label: "Regulator",
        value: "In Dubai, sales are registered with the Dubai Land Department; off-plan projects with RERA.",
      },
    ],
    cta: "Explore the UAE",
  },
};

// The draft for a country, or a plain fallback built from its name so a
// country added later still gets a section.
export function draftContent(country) {
  return (
    COUNTRY_CONTENT[country?.code] || {
      tagline: `Property in ${country?.name || "this country"}.`,
      intro: "",
      facts: [],
      cta: `Explore ${country?.short_name || country?.name || "this country"}`,
    }
  );
}

// What the page shows: the saved text where there is some, else the draft.
// banner is the saved photo's URL, or "" (the page then uses a listing's).
export function countryContent(country) {
  const draft = draftContent(country);
  const saved = country?.content || {};
  const text = (v) => (typeof v === "string" && v.trim() ? v.trim() : "");
  return {
    tagline: text(saved.tagline) || draft.tagline,
    intro: text(saved.intro) || draft.intro,
    cta: text(saved.cta) || draft.cta,
    facts: Array.isArray(saved.facts) && saved.facts.length > 0 ? saved.facts : draft.facts,
    banner: text(saved.banner?.url),
  };
}
