import { connectDB } from "@/lib/db";
import { Country } from "@/models/countryModel";
import { cached } from "@/lib/cache";
import { COUNTRY_DEFAULTS } from "@/lib/countries";

// Public list of the countries the site serves: what the country switcher
// (Phase 4) and country-aware pages need. Only active countries; the
// database wins over the code defaults in lib/countries.js, which are also
// the answer if the database can't be read.
const TTL_MS = 5 * 60 * 1000;

const PUBLIC_FIELDS = [
  "code",
  "name",
  "short_name",
  "is_default",
  "sort_order",
  "currency",
  "budget_steps",
  "area_units",
  "default_area_unit",
  "region_label",
  "regulatory",
  "cities",
  "timezones",
  "hero",
];

const pick = (obj) =>
  Object.fromEntries(PUBLIC_FIELDS.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k]]));

async function loadCountries() {
  let docs = [];
  try {
    await connectDB();
    docs = await Country.find({}).lean();
  } catch (error) {
    console.error("Countries: database unavailable, using defaults:", error.message);
  }
  const byCode = new Map(Object.values(COUNTRY_DEFAULTS).map((c) => [c.code, c]));
  for (const doc of docs) byCode.set(doc.code, { ...byCode.get(doc.code), ...doc });

  return [...byCode.values()]
    .filter((c) => c.is_active)
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .map((c) => {
      const out = pick(c);
      // Hero media is only public once it is complete (see heroSchema).
      if (out.hero?.mode === "video" && !(out.hero.video?.url && out.hero.poster?.url)) {
        out.hero = { mode: "property_photo" };
      }
      return out;
    });
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ success: false, message: "Method not allowed" });
  }
  try {
    const countries = await cached("countries:active", TTL_MS, loadCountries);
    res.status(200).json({ success: true, countries });
  } catch (error) {
    console.error("Fetch countries error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch countries" });
  }
}
