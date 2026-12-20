// Server-only: what the "Explore International" page shows for each active
// country — how many listings it has, its top cities, a few banner listings
// and the builders with listings there. Cached for a minute; the page is
// server-rendered, so this keeps it cheap.
import { connectDB } from "@/lib/db";
import { Property } from "@/models/propertyModel";
import { Builder } from "@/models/builderModel";
import { cached } from "@/lib/cache";
import { DEFAULT_COUNTRY } from "@/lib/countries";
import { getActiveCountries } from "@/lib/activeCountries";
import { getListingSettings } from "@/lib/listingSettings";
import { publicScope, sampleScope } from "@/lib/propertySearch";
import { toPublicProperties } from "@/lib/publicProperty";

const TTL_MS = 60 * 1000;
const BANNER_LISTINGS = 4;
const MAX_BUILDERS = 8;
const TOP_CITIES = 5;

// Featured first, then premium and top projects, then the newest.
const BANNER_SORT = { is_featured: -1, is_premium: -1, is_top_project: -1, createdAt: -1 };

async function countrySection(country, settings) {
  const scope = { status: "available", ...publicScope(country.code, settings) };

  const [total, listings, cities, builderIds] = await Promise.all([
    Property.countDocuments(scope),
    Property.find(scope)
      .sort(BANNER_SORT)
      .limit(BANNER_LISTINGS)
      .select("-description -amenities")
      .populate("builder"),
    Property.aggregate([
      { $match: scope },
      { $group: { _id: "$address.city", count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
      { $limit: TOP_CITIES },
      { $project: { _id: 0, city: "$_id", count: 1 } },
    ]),
    Property.distinct("builder", { ...scope, builder: { $ne: null } }),
  ]);

  // Builders carry no country. As on the home page (pages/api/builders.js),
  // India shows every builder with a logo, since all existing ones are Indian;
  // elsewhere only builders with a listing in that country.
  // Sample builders never appear in India's list (they are all elsewhere).
  const builderFilter = {
    "logo.url": { $exists: true, $ne: "" },
    ...(country.code === DEFAULT_COUNTRY ? { is_sample: { $ne: true } } : sampleScope(settings)),
  };
  if (country.code !== DEFAULT_COUNTRY) builderFilter._id = { $in: builderIds };
  const builders = await Builder.find(builderFilter)
    .select("name logo is_premium")
    .sort({ is_premium: -1, name: 1 })
    .limit(MAX_BUILDERS)
    .lean();

  return {
    code: country.code,
    name: country.name,
    short_name: country.short_name,
    currency: country.currency,
    content: country.content || null,
    total,
    cities: cities.filter((c) => c.city),
    listings: toPublicProperties(listings, settings),
    builders: builders.map((b) => ({ _id: String(b._id), name: b.name, logo: b.logo?.url || "" })),
  };
}

async function load() {
  await connectDB();
  const [countries, settings] = await Promise.all([getActiveCountries(), getListingSettings()]);
  const sections = await Promise.all(countries.map((c) => countrySection(c, settings)));
  // Plain JSON for getServerSideProps (ObjectIds and Dates become strings).
  return JSON.parse(JSON.stringify(sections));
}

export function getInternationalData() {
  return cached("international:sections", TTL_MS, load);
}
