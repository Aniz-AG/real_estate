// Admin: the home page hero, site-wide and per country (/admin/countries).
//
// GET  { global, countries: [{ code, name, short_name, is_active, hero }] }
// PUT  JSON { target: "global" | country code, hero }. Files are uploaded
//      to Cloudinary by the browser first (api/admin/cloudinary-signature);
//      files the new hero no longer uses are deleted.
import { connectDB } from "@/lib/db";
import { withAuth } from "@/lib/middleware";
import { deleteFromCloudinary } from "@/lib/helpers";
import { COUNTRY_DEFAULTS, normalizeCountryCode } from "@/lib/countries";
import { invalidateHeroCaches, parseHero, replacedUploads } from "@/lib/heroMedia";
import { Country } from "@/models/countryModel";
import { SiteSettings } from "@/models/siteSettingsModel";

const plain = (doc) => (doc?.toObject ? doc.toObject() : doc || {});

async function getHeroes(req, res) {
  const [settings, docs] = await Promise.all([
    SiteSettings.findOne().select("hero").lean(),
    Country.find({}).select("code name short_name is_active sort_order hero").lean(),
  ]);
  const byCode = new Map(Object.values(COUNTRY_DEFAULTS).map((c) => [c.code, c]));
  for (const d of docs) byCode.set(d.code, { ...byCode.get(d.code), ...d });
  const countries = [...byCode.values()]
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .map((c) => ({ code: c.code, name: c.name, short_name: c.short_name || c.name, is_active: Boolean(c.is_active), hero: c.hero || null }));
  return res.status(200).json({ success: true, global: settings?.hero || null, countries });
}

async function saveHero(req, res) {
  const { target } = req.body || {};
  let hero;
  try {
    hero = parseHero(req.body?.hero);
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }

  let previous;
  let label;
  if (target === "global") {
    const settings = await SiteSettings.findOne().select("hero").lean();
    previous = settings?.hero;
    await SiteSettings.findOneAndUpdate({}, { hero }, { upsert: true, setDefaultsOnInsert: true, runValidators: true });
    label = "Site-wide hero";
  } else {
    const code = normalizeCountryCode(target);
    if (!code) return res.status(400).json({ success: false, message: "Unknown country." });
    let doc = await Country.findOne({ code });
    if (!doc) doc = new Country({ ...COUNTRY_DEFAULTS[code] });
    previous = plain(doc.hero);
    doc.hero = hero;
    await doc.save();
    label = `${doc.short_name || doc.name} hero`;
  }
  invalidateHeroCaches();

  const old = replacedUploads(previous, hero);
  for (const id of old.video) deleteFromCloudinary(id, "video").catch(() => {});
  for (const id of old.image) deleteFromCloudinary(id, "image").catch(() => {});

  return res.status(200).json({ success: true, message: `${label} saved.` });
}

async function handler(req, res) {
  try {
    await connectDB();
    if (req.method === "GET") return await getHeroes(req, res);
    if (req.method === "PUT") return await saveHero(req, res);
    res.setHeader("Allow", "GET, PUT");
    return res.status(405).json({ success: false, message: "Method not allowed" });
  } catch (error) {
    console.error("Admin hero:", error);
    const invalid = error.name === "ValidationError";
    return res.status(invalid ? 400 : 500).json({
      success: false,
      message: invalid ? Object.values(error.errors)[0]?.message : "Could not save the hero.",
    });
  }
}

export default withAuth(handler, true); // Admin only
