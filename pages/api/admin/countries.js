// Admin: the countries the site serves (/admin/countries).
//
// GET  every known country (code defaults merged with the database), active
//      or not, with its listing count and the draft text for its section on
//      the International page.
// PUT  multipart form: code, and any of is_active, sort_order, name,
//      short_name, content (JSON: tagline, intro, cta, facts), banner (image
//      file), remove_banner. Creates the country's document from the code
//      defaults if it has none yet.
import fs from "fs";
import formidable from "formidable";
import { connectDB } from "@/lib/db";
import { withAuth } from "@/lib/middleware";
import { cacheDelete } from "@/lib/cache";
import { uploadToCloudinary, deleteFromCloudinary } from "@/lib/helpers";
import { COUNTRY_DEFAULTS, DEFAULT_COUNTRY, countryFilter, normalizeCountryCode } from "@/lib/countries";
import { draftContent } from "@/lib/countryContent";
import { Country, CONTENT_LIMITS } from "@/models/countryModel";
import { Property } from "@/models/propertyModel";

export const config = { api: { bodyParser: false } };

const MAX_BANNER_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

// Every cache built from the countries collection.
function invalidateCountryCaches() {
  cacheDelete("countries:active");
  cacheDelete("international:sections");
}

async function listCountries(req, res) {
  const docs = await Country.find({}).lean();
  const byCode = new Map(Object.values(COUNTRY_DEFAULTS).map((c) => [c.code, { ...c, saved: false }]));
  for (const doc of docs) byCode.set(doc.code, { ...byCode.get(doc.code), ...doc, saved: true });

  const countries = await Promise.all(
    [...byCode.values()]
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      .map(async (c) => ({
        code: c.code,
        name: c.name,
        short_name: c.short_name || c.name,
        is_active: Boolean(c.is_active),
        is_default: c.code === DEFAULT_COUNTRY,
        sort_order: c.sort_order ?? 0,
        saved: c.saved,
        content: c.content || null,
        draft: draftContent(c),
        listings: await Property.countDocuments({ status: "available", ...countryFilter(c.code) }),
      })),
  );
  return res.status(200).json({ success: true, countries });
}

const text = (v) => (typeof v === "string" ? v.trim() : "");

// The content JSON from the form, checked field by field. Throws a message
// fit to show the admin.
function parseContent(raw) {
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    throw new Error("The country text could not be read. Reload the page and try again.");
  }
  if (!input || typeof input !== "object") throw new Error("The country text could not be read.");
  const out = { tagline: text(input.tagline), intro: text(input.intro), cta: text(input.cta) };
  for (const key of ["tagline", "intro", "cta"]) {
    if (out[key].length > CONTENT_LIMITS[key]) {
      throw new Error(`The ${key === "cta" ? "button text" : key} is too long (at most ${CONTENT_LIMITS[key]} characters).`);
    }
  }
  const facts = Array.isArray(input.facts) ? input.facts : [];
  out.facts = facts
    .map((f) => ({ label: text(f?.label), value: text(f?.value) }))
    .filter((f) => f.label || f.value);
  if (out.facts.length > CONTENT_LIMITS.facts) throw new Error(`At most ${CONTENT_LIMITS.facts} facts.`);
  for (const f of out.facts) {
    if (!f.label || !f.value) throw new Error("Each fact needs both a label and a value.");
    if (f.label.length > CONTENT_LIMITS.fact_label || f.value.length > CONTENT_LIMITS.fact_value) {
      throw new Error(
        `A fact is too long (label at most ${CONTENT_LIMITS.fact_label}, value at most ${CONTENT_LIMITS.fact_value} characters).`,
      );
    }
  }
  return out;
}

async function updateCountry(req, res) {
  const form = formidable({ maxFileSize: MAX_BANNER_BYTES, maxFiles: 1 });
  let fields;
  let files;
  try {
    [fields, files] = await form.parse(req);
  } catch (error) {
    const tooBig = /maxFileSize|exceeded/i.test(error.message || "");
    return res.status(400).json({
      success: false,
      message: tooBig ? "The banner photo must be 5 MB or smaller." : "The form could not be read.",
    });
  }
  const field = (name) => (Array.isArray(fields[name]) ? fields[name][0] : fields[name]);
  const bannerFile = Array.isArray(files.banner) ? files.banner[0] : files.banner;
  const cleanup = () => bannerFile?.filepath && fs.unlink(bannerFile.filepath, () => {});

  try {
    const code = normalizeCountryCode(field("code"));
    if (!code) return res.status(400).json({ success: false, message: "Unknown country." });

    let doc = await Country.findOne({ code });
    if (!doc) doc = new Country({ ...COUNTRY_DEFAULTS[code] });

    if (field("is_active") !== undefined) {
      const active = field("is_active") === "true";
      if (!active && code === DEFAULT_COUNTRY) {
        return res.status(400).json({ success: false, message: "The default country can't be switched off." });
      }
      doc.is_active = active;
    }
    if (field("sort_order") !== undefined) {
      const n = Number(field("sort_order"));
      if (!Number.isInteger(n) || n < 0 || n > 99) {
        return res.status(400).json({ success: false, message: "Order must be a whole number from 0 to 99." });
      }
      doc.sort_order = n;
    }
    for (const key of ["name", "short_name"]) {
      if (field(key) === undefined) continue;
      const v = text(field(key));
      if (!v || v.length > 60) {
        return res.status(400).json({ success: false, message: `The ${key === "name" ? "name" : "short name"} must be 1 to 60 characters.` });
      }
      doc[key] = v;
    }

    let content;
    if (field("content") !== undefined) {
      try {
        content = parseContent(field("content"));
      } catch (error) {
        return res.status(400).json({ success: false, message: error.message });
      }
    }

    if (bannerFile) {
      if (!IMAGE_TYPES.includes(bannerFile.mimetype)) {
        return res.status(400).json({ success: false, message: "The banner must be a JPEG, PNG, WebP or AVIF image." });
      }
    }

    const previous = doc.content?.toObject ? doc.content.toObject() : doc.content || {};
    const next = { ...previous, ...(content || {}) };
    let oldBannerId = "";
    if (bannerFile) {
      const uploaded = await uploadToCloudinary(bannerFile.filepath, "countries", "image");
      oldBannerId = previous.banner?.public_id || "";
      next.banner = uploaded;
    } else if (field("remove_banner") === "true") {
      oldBannerId = previous.banner?.public_id || "";
      next.banner = { public_id: "", url: "" };
    }
    if (content || bannerFile || field("remove_banner") === "true") doc.content = next;

    await doc.save();
    invalidateCountryCaches();
    if (oldBannerId) deleteFromCloudinary(oldBannerId).catch(() => {});

    return res.status(200).json({ success: true, message: `${doc.short_name || doc.name} saved.` });
  } catch (error) {
    console.error("Admin countries: update failed:", error);
    const message = error.name === "ValidationError" ? Object.values(error.errors)[0]?.message : "Could not save the country.";
    return res.status(error.name === "ValidationError" ? 400 : 500).json({ success: false, message });
  } finally {
    cleanup();
  }
}

async function handler(req, res) {
  await connectDB();
  if (req.method === "GET") return listCountries(req, res);
  if (req.method === "PUT") return updateCountry(req, res);
  res.setHeader("Allow", "GET, PUT");
  return res.status(405).json({ success: false, message: "Method not allowed" });
}

export default withAuth(handler, true); // Admin only
