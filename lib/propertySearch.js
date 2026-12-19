// Server-only: the listing search shared by /api/property/search and, later,
// the AI concierge (Phase 7). Pure functions: they build Mongo filters and
// never touch the database themselves.
import { countryFilter } from "@/lib/countries";
import { asString, literalRegExp } from "@/lib/sanitize";

// Which listings the public may see at all, in one country:
// - the country (India also matches listings with no country yet),
// - and no sample listings unless Settings shows them.
export function publicScope(country, settings) {
  return { ...countryFilter(country), ...sampleScope(settings) };
}

// Just the sample rule, for routes that aren't scoped to one country
// (a listing's own page, an agent's or builder's listings, saved listings).
export function sampleScope(settings) {
  return settings?.show_sample_listings ? {} : { is_sample: { $ne: true } };
}

const LAND_TYPES = new Set(["plot", "land", "commercial_land", "agricultural_land", "farm_house"]);

const TYPE_ALIASES = {
  flat: ["flat", "apartment", "multistorey_apartment", "builder_floor", "penthouse", "studio_apartment"],
  house: ["house", "villa", "residential_house"],
  plot: ["plot", "land"],
  land: ["plot", "land"],
  shop: ["shop", "showroom"],
  plot_land: ["plot", "land"],
  commercial_office: ["office_space"],
  shops_showrooms: ["shop", "showroom"],
  other_commercial: ["warehouse", "godown", "industrial_building", "industrial_shed"],
  agricultural_land: ["agricultural_land"],
  farm_house: ["farm_house"],
};

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const list = (v) => (typeof v === "string" ? v.split(",").filter(Boolean) : []);

// The search body (see pages/browse.js handleSearch) → Mongo filter, sort and
// paging. `scope` is merged in last (publicScope for the public site).
export function buildSearchQuery(params = {}, scope = {}) {
  const {
    city, state, locality, property_category, property_type, bhk_type, usage_type,
    minPrice, maxPrice, minArea, maxArea, possession_status, sale_type, posted_since,
    posted_by, ownership, furnishing, amenities, facing, floor, bathrooms, bedrooms,
    has_photos, has_videos, verified_only, status, sort_by, page, limit,
  } = params;

  const filter = {};
  let expandedTypes = null;

  // Exact, case-insensitive city match, so "Pune" doesn't match "Punee".
  if (city && typeof city === "string") {
    const cityList = city.split(",").map((v) => v.trim()).filter(Boolean);
    if (cityList.length === 1) {
      filter["address.city"] = { $regex: new RegExp(`^${escapeRegExp(cityList[0])}$`, "i") };
    } else if (cityList.length > 1) {
      filter["address.city"] = { $in: cityList.map((v) => new RegExp(`^${escapeRegExp(v)}$`, "i")) };
    }
  }
  // Escaped: raw user input as a pattern can hang the database (ReDoS) or 500.
  if (asString(state)) filter["address.state"] = literalRegExp(state);
  if (asString(locality)) filter["address.locality"] = literalRegExp(locality);

  // Scalar filters accept plain strings only, never Mongo operator objects.
  if (asString(property_category)) filter.property_category = asString(property_category);

  // Property type (comma-separated), with alias expansion.
  const types = list(property_type);
  if (types.length > 0) {
    const expanded = new Set();
    types.forEach((type) => (TYPE_ALIASES[type] || [type]).forEach((v) => expanded.add(v)));
    expandedTypes = expanded;
    filter.property_type = { $in: Array.from(expanded) };
  }

  // BHK (comma-separated); ignored when only land types are selected.
  const bhks = list(bhk_type);
  if (bhks.length > 0) {
    const expandedList = expandedTypes ? Array.from(expandedTypes) : [];
    const isLandOnly = expandedList.length > 0 && expandedList.every((v) => LAND_TYPES.has(v));
    if (!isLandOnly) filter.bhk_type = { $in: bhks };
  }

  if (asString(usage_type)) filter.usage_type = asString(usage_type);
  if (asString(status)) filter.status = asString(status);

  if (bedrooms) filter.nums_bedrooms = { $gte: parseInt(bedrooms) };
  const bathroomValues = list(bathrooms).map(Number);
  if (bathroomValues.length > 0) filter.nums_bathrooms = { $in: bathroomValues };

  // Price: matches when the listing's own range ([price, price_max], or just
  // [price, price]) overlaps the buyer's budget. Amounts are in the country's
  // own currency, like the listings.
  if (minPrice || maxPrice) {
    const min = minPrice ? parseInt(minPrice) : 0;
    const max = maxPrice ? parseInt(maxPrice) : Number.MAX_SAFE_INTEGER;
    filter.$and = filter.$and || [];
    filter.$and.push(
      { price: { $lte: max } },
      { $or: [{ price_max: { $gte: min } }, { price_max: { $exists: false }, price: { $gte: min } }] },
    );
  }

  // Area range.
  if (minArea || maxArea) {
    const areaFilter = {};
    if (minArea) areaFilter.$gte = parseInt(minArea);
    if (maxArea) areaFilter.$lte = parseInt(maxArea);
    const expandedList = expandedTypes ? Array.from(expandedTypes) : [];
    const hasExpandedTypes = expandedList.length > 0;
    const hasLandType = expandedList.some((v) => LAND_TYPES.has(v));
    const isLandOnly = hasExpandedTypes && expandedList.every((v) => LAND_TYPES.has(v));
    if (isLandOnly) {
      filter.plot_area = areaFilter;
    } else {
      filter.$or = filter.$or || [];
      filter.$or.push({ covered_area: areaFilter }, { square_feet: areaFilter }, { carpet_area: areaFilter });
      if (!hasExpandedTypes || hasLandType) filter.$or.push({ plot_area: areaFilter });
    }
  }

  const inList = (field, value) => {
    const values = list(value);
    if (values.length > 0) filter[field] = { $in: values };
  };
  inList("possession_status", possession_status);
  inList("sale_type", sale_type);

  if (posted_since && posted_since !== "") {
    const dateThreshold = new Date();
    dateThreshold.setDate(dateThreshold.getDate() - parseInt(posted_since));
    filter.createdAt = { $gte: dateThreshold };
  }

  inList("posted_by_type", posted_by);
  inList("ownership", ownership);
  inList("furnishing", furnishing);
  list(amenities).forEach((amenity) => {
    filter[`amenities.${amenity}`] = true;
  });
  inList("facing", facing);
  inList("floor_number", floor);

  if (has_photos === true || has_photos === "true") filter["photos.0"] = { $exists: true };
  if (has_videos === true || has_videos === "true") filter.video_url = { $exists: true, $ne: "" };
  if (verified_only === true || verified_only === "true") filter.is_verified = true;

  Object.assign(filter, scope);

  // "Relevance" (and no sort_by at all) ranks featured/premium first, then
  // recency — distinct from "Most Recent", a pure createdAt sort.
  const SORTS = {
    price_low: { price: 1 },
    price_high: { price: -1 },
    newest: { createdAt: -1 },
    rate_low: { price_per_sqft: 1 },
    rate_high: { price_per_sqft: -1 },
  };
  const sort = SORTS[sort_by] || { is_featured: -1, is_premium: -1, createdAt: -1 };

  const pageNumber = Math.max(parseInt(page || 1), 1);
  const perPage = Math.min(Math.max(parseInt(limit || 12), 1), 50);
  return { filter, sort, page: pageNumber, perPage, skip: (pageNumber - 1) * perPage };
}
