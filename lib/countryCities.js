// City lists per country, in the { name, state } shape of lib/indiaCities.js
// ("state" holds the emirate for the UAE). Browser-safe.
import { INDIA_CITIES } from "@/lib/indiaCities";
import { normalizeCountryCode, DEFAULT_COUNTRY } from "@/lib/countries";

export const UAE_CITIES = [
  { name: "Dubai", state: "Dubai" },
  { name: "Abu Dhabi", state: "Abu Dhabi" },
  { name: "Sharjah", state: "Sharjah" },
  { name: "Ajman", state: "Ajman" },
  { name: "Ras Al Khaimah", state: "Ras Al Khaimah" },
  { name: "Al Ain", state: "Abu Dhabi" },
  { name: "Fujairah", state: "Fujairah" },
  { name: "Umm Al Quwain", state: "Umm Al Quwain" },
];

const CITIES = { IN: INDIA_CITIES, AE: UAE_CITIES };

export function citiesFor(country) {
  return CITIES[normalizeCountryCode(country) || DEFAULT_COUNTRY] || INDIA_CITIES;
}

// In the UAE people search by community ("Dubai Marina") more than by city,
// so the city picker also offers the best-known communities. Each one is a
// city plus a locality: /browse?city=Dubai&locality=Dubai%20Marina.
export const UAE_COMMUNITIES = [
  { name: "Dubai Marina", city: "Dubai" },
  { name: "Downtown Dubai", city: "Dubai" },
  { name: "Business Bay", city: "Dubai" },
  { name: "Palm Jumeirah", city: "Dubai" },
  { name: "Jumeirah Village Circle", city: "Dubai" },
  { name: "Dubai Hills Estate", city: "Dubai" },
  { name: "Jumeirah Lake Towers", city: "Dubai" },
  { name: "Arabian Ranches", city: "Dubai" },
  { name: "Saadiyat Island", city: "Abu Dhabi" },
  { name: "Yas Island", city: "Abu Dhabi" },
  { name: "Al Reem Island", city: "Abu Dhabi" },
  { name: "Al Majaz", city: "Sharjah" },
  { name: "Aljada", city: "Sharjah" },
  { name: "Al Marjan Island", city: "Ras Al Khaimah" },
];

const COMMUNITIES = { AE: UAE_COMMUNITIES };

export function communitiesFor(country) {
  return COMMUNITIES[normalizeCountryCode(country) || DEFAULT_COUNTRY] || [];
}

export const communityHref = (community) =>
  `/browse?city=${encodeURIComponent(community.city)}&locality=${encodeURIComponent(community.name)}`;
