// Country-aware pieces shared by the admin add and edit listing forms.
//
// The admin picks a country before the add form opens (?country=AE); the edit
// form shows the listing's own country, fixed. Everything that differs by
// country (cities, the State/Emirate list, the pincode, the currency, the
// RERA label, area units) comes from countryFormConfig() so both forms agree.
import Link from "next/link";
import { Banknote, Globe2, IndianRupee, Lock } from "lucide-react";
import { COUNTRY_CODES, resolveCountry } from "@/lib/countries";
import { citiesFor, communitiesFor } from "@/lib/countryCities";
import { INDIA_STATES } from "@/lib/indiaCities";
import { formatMoney, formatMoneyFull } from "@/lib/money";
import { PRICE_UNITS } from "@/lib/constants";

const UAE_EMIRATES = [
  "Abu Dhabi",
  "Dubai",
  "Sharjah",
  "Ajman",
  "Umm Al Quwain",
  "Ras Al Khaimah",
  "Fujairah",
];

const REGIONS = { IN: INDIA_STATES, AE: UAE_EMIRATES };

const CURRENCY_ICONS = { INR: IndianRupee };

export function countryFormConfig(code) {
  const country = resolveCountry(code);
  const cities = citiesFor(country.code);
  const postal = country.postal_code || {};
  const units = PRICE_UNITS.filter((u) => (country.area_units || []).includes(u.value));
  return {
    code: country.code,
    name: country.name,
    shortName: country.short_name,
    cities,
    // Community names ("Dubai Marina") offered for the locality field.
    localities: communitiesFor(country.code),
    regionLabel: country.region_label || "Region",
    regions: REGIONS[country.code] || [],
    // The State/Emirate a known city is in, or null.
    regionForCity: (city) => {
      const name = String(city || "").trim().toLowerCase();
      if (!name) return null;
      return cities.find((c) => c.name.toLowerCase() === name)?.state || null;
    },
    // Pincode field: shown only where the country has postal codes.
    postal: {
      show: Boolean(postal.pattern || postal.required),
      label: postal.label || "Postal code",
      required: Boolean(postal.required),
      pattern: postal.pattern || undefined,
      maxLength: postal.pattern === "^\\d{6}$" ? 6 : undefined,
      placeholder: postal.pattern === "^\\d{6}$" ? "6-digit pincode" : "",
    },
    currencyCode: country.currency.code,
    currencySymbol: country.currency.symbol,
    CurrencyIcon: CURRENCY_ICONS[country.currency.code] || Banknote,
    reraLabel: country.regulatory?.number_label || "RERA no.",
    // Contact numbers aren't validated; the hint shows the local format.
    phonePlaceholder:
      country.code === "AE" ? "e.g., +971 50 123 4567" : "10-digit phone number",
    priceUnits: units.length ? units : PRICE_UNITS,
    defaultUnit: country.default_area_unit || "sqft",
  };
}

// "Where is this property?" — shown before the add form when no country was chosen.
export function CountryChooser({ hrefFor }) {
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-gray-200 bg-white p-6 shadow-lg sm:p-8">
      <div className="mb-6 flex items-center gap-3">
        <Globe2 className="h-6 w-6 text-primary" />
        <h2 className="text-xl font-bold text-gray-900">Where is this property?</h2>
      </div>
      <p className="mb-6 text-sm text-gray-600">
        The country sets the cities, the currency and the address fields. It can&apos;t be changed
        after the listing is saved.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {COUNTRY_CODES.map((code) => {
          const config = countryFormConfig(code);
          return (
            <Link
              key={code}
              href={hrefFor(code)}
              className="flex min-h-[64px] items-center justify-between rounded-xl border border-gray-200 px-5 py-4 transition-colors hover:border-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span>
                <span className="block font-semibold text-gray-900">{config.name}</span>
                <span className="block text-sm text-gray-500">
                  {config.currencyCode} · {config.cities.length} cities
                </span>
              </span>
              <config.CurrencyIcon className="h-5 w-5 text-gray-400" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}

// The listing's country, shown as fixed. `changeHref` (add form only) links
// back to the chooser while nothing is saved yet.
export function CountryBadge({ code, changeHref }) {
  const config = countryFormConfig(code);
  return (
    <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-gray-200 bg-white px-4 py-2 text-sm">
      <Lock className="h-3.5 w-3.5 text-gray-400" aria-hidden="true" />
      <span className="text-gray-500">Country</span>
      <span className="font-semibold text-gray-900">{config.name}</span>
      <span className="text-gray-400">·</span>
      <span className="text-gray-600">{config.currencyCode}</span>
      {changeHref && (
        <Link href={changeHref} className="ml-1 font-medium text-primary hover:underline">
          Change
        </Link>
      )}
    </div>
  );
}

// "AED 1.85M · AED 1,850,000" under a price field, so a missing zero is easy to spot.
export function MoneyPreview({ value, code }) {
  const short = formatMoney(value, code);
  if (!short) return null;
  return (
    <p className="mt-1 text-xs text-gray-500" aria-live="polite">
      {short} · {formatMoneyFull(value, code)}
    </p>
  );
}
