#!/usr/bin/env node
/*
 * Sample UAE listings (docs/REVAMP_PLAN.md §1.6), so the UAE pages can be
 * previewed before real listings exist.
 *
 *   node scripts/seed/uae-sample-listings.mjs --photos=<file.json>           dry run (default)
 *   node scripts/seed/uae-sample-listings.mjs --photos=<file.json> --apply   insert
 *   node scripts/seed/uae-sample-listings.mjs --remove [--apply]             delete every sample
 *
 * Options
 *   --uri=<mongodb uri>     Database to use. Default: MONGO_URI from the environment or .env.
 *   --confirm=<db name>     Required with --apply when the host isn't this machine,
 *                           e.g. --confirm=realestate for production.
 *   --photos=<file.json>    Photos per listing: { "<key>": [photo, …], … } with the keys
 *                           listed by a dry run. A photo is an https URL, or
 *                           { "url": "https://…", "credit": "Author, CC BY 2.0, via Wikimedia Commons" };
 *                           credits are added to the listing's description, as CC BY
 *                           licences require. Only photos we may use. Required for a
 *                           remote database.
 *   --placeholder-photos    Use the site's placeholder image instead. This machine only.
 *   --owner=<user id>       Who the listings are "uploaded by". Default: the first admin.
 *
 * Safety
 *   - Every listing is is_sample: true and country: "AE". Public pages hide samples
 *     unless Admin → Settings → "Show sample listings" is on, and badge them when shown.
 *   - Idempotent: a sample whose title already exists is skipped.
 *   - Inserted _ids are saved to scripts/migrations/out/<timestamp>-<db>-uae-samples.json.
 *   - --remove deletes only { is_sample: true, country: "AE" } listings and the sample
 *     builders (is_sample: true) no other listing uses; nothing else is touched.
 *
 * Builders
 *   Three fictional UAE builders (is_sample: true) are created, or reused, and each
 *   sample listing is linked to one. Their logos are served by the site itself
 *   (public/samples/builders/*.svg), so deploy before running this on production.
 *   Listings that already exist are linked too, so re-running only adds the links.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import mongoose from "mongoose";

// The repo's .js files are ES modules in a package without "type": "module";
// Node loads them fine but warns about each one. Keep every other warning.
const defaultWarningListeners = process.listeners("warning");
process.removeAllListeners("warning");
process.on("warning", (w) => {
  if (w.code !== "MODULE_TYPELESS_PACKAGE_JSON") for (const l of defaultWarningListeners) l(w);
});

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT_DIR = path.join(ROOT, "scripts", "migrations", "out");
// The site's own placeholder (public/placeholder.svg); local previews only.
const PLACEHOLDER = "/placeholder.svg";

// ---------------------------------------------------------------- arguments
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const m = a.match(/^--([^=]+)(?:=(.*))?$/);
    if (!m) fail(`Unknown argument: ${a}`);
    return [m[1], m[2] ?? true];
  }),
);
const known = new Set(["apply", "uri", "confirm", "photos", "placeholder-photos", "owner", "remove", "dry-run"]);
for (const k of Object.keys(args)) if (!known.has(k)) fail(`Unknown option --${k}`);
const APPLY = Boolean(args.apply) && !args["dry-run"];

function fail(msg) {
  console.error(`\n✖ ${msg}\n`);
  process.exit(1);
}

// ---------------------------------------------------------------- connection
function resolveUri() {
  if (typeof args.uri === "string") return args.uri;
  if (!process.env.MONGO_URI) {
    const envFile = path.join(ROOT, ".env");
    if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
  }
  if (!process.env.MONGO_URI) fail("No database: pass --uri=… or set MONGO_URI.");
  return process.env.MONGO_URI;
}

// Hosts only, never credentials.
function describeUri(uri) {
  const afterScheme = uri.replace(/^mongodb(\+srv)?:\/\//, "");
  const hostPart = afterScheme.replace(/^[^@/]*@/, "").split("/")[0].split("?")[0];
  return hostPart.split(",").map((h) => h.replace(/:\d+$/, ""));
}
const isLocalHost = (h) => ["localhost", "127.0.0.1", "::1", "[::1]"].includes(h);

// ---------------------------------------------------------------- the builders
// Fictional names, not real developers. Logos live in public/samples/builders.
const SAMPLE_BUILDERS = [
  {
    key: "seabreeze-crest",
    name: "Seabreeze Crest Developments",
    city: "Dubai",
    state: "Dubai",
    description: "A sample builder that shows how UAE developers appear on VSK Estates. Not a real company.",
  },
  {
    key: "dune-and-palm",
    name: "Dune & Palm Builders",
    city: "Dubai",
    state: "Dubai",
    description: "A sample builder that shows how UAE developers appear on VSK Estates. Not a real company.",
  },
  {
    key: "falcon-arc",
    name: "Falcon Arc Properties",
    city: "Abu Dhabi",
    state: "Abu Dhabi",
    description: "A sample builder that shows how UAE developers appear on VSK Estates. Not a real company.",
  },
];
const builderLogo = (key) => ({ public_id: `samples/builders/${key}`, url: `/samples/builders/${key}.svg` });

// ---------------------------------------------------------------- the listings
// Prices in AED, areas in sq.ft. Illustrative figures, not offers.
const SAMPLES = [
  {
    key: "dubai-marina",
    builder: "seabreeze-crest",
    title: "Marina-view 2 BHK apartment",
    address: { property_address: "Marina Walk, Dubai Marina", locality: "Dubai Marina", city: "Dubai", state: "Dubai" },
    property_type: "apartment", bhk_type: "2 BHK", nums_bedrooms: 2, nums_bathrooms: 3,
    price: 2450000, covered_area: 1320, usage_type: "sale", possession_status: "ready_to_move", furnishing: "semi_furnished",
  },
  {
    key: "downtown-dubai",
    builder: "dune-and-palm",
    title: "1 BHK apartment near the Burj Khalifa",
    address: { property_address: "Sheikh Mohammed bin Rashid Blvd, Downtown Dubai", locality: "Downtown Dubai", city: "Dubai", state: "Dubai" },
    property_type: "apartment", bhk_type: "1 BHK", nums_bedrooms: 1, nums_bathrooms: 2,
    price: 1850000, covered_area: 860, usage_type: "sale", possession_status: "ready_to_move", furnishing: "furnished",
  },
  {
    key: "jvc-townhouse",
    builder: "dune-and-palm",
    title: "3 BHK townhouse in Jumeirah Village Circle",
    address: { property_address: "District 12, Jumeirah Village Circle", locality: "Jumeirah Village Circle", city: "Dubai", state: "Dubai" },
    property_type: "townhouse", bhk_type: "3 BHK", nums_bedrooms: 3, nums_bathrooms: 4,
    price: 2900000, covered_area: 2150, usage_type: "sale", possession_status: "under_construction", furnishing: "unfurnished",
  },
  {
    key: "palm-jumeirah",
    builder: "seabreeze-crest",
    title: "5 BHK beachfront villa on Palm Jumeirah",
    address: { property_address: "Frond G, Palm Jumeirah", locality: "Palm Jumeirah", city: "Dubai", state: "Dubai" },
    property_type: "villa", bhk_type: "5 BHK", nums_bedrooms: 5, nums_bathrooms: 6,
    price: 28000000, covered_area: 7200, usage_type: "sale", possession_status: "ready_to_move", furnishing: "furnished",
  },
  {
    key: "saadiyat-island",
    builder: "falcon-arc",
    title: "3 BHK apartment on Saadiyat Island",
    address: { property_address: "Saadiyat Cultural District", locality: "Saadiyat Island", city: "Abu Dhabi", state: "Abu Dhabi" },
    property_type: "apartment", bhk_type: "3 BHK", nums_bedrooms: 3, nums_bathrooms: 4,
    price: 4200000, covered_area: 2050, usage_type: "sale", possession_status: "under_construction", furnishing: "unfurnished",
  },
  {
    key: "sharjah-al-majaz",
    builder: "falcon-arc",
    title: "2 BHK apartment for rent in Al Majaz",
    address: { property_address: "Al Majaz Waterfront, Al Majaz", locality: "Al Majaz", city: "Sharjah", state: "Sharjah" },
    property_type: "apartment", bhk_type: "2 BHK", nums_bedrooms: 2, nums_bathrooms: 2,
    price: 65000, covered_area: 1150, usage_type: "rent", possession_status: "ready_to_move", furnishing: "unfurnished",
  },
];

const DESCRIPTION =
  "This is a sample listing that shows how UAE properties appear on VSK Estates. " +
  "It is not a real property on offer. Prices are in AED and indicative only.";

// "https://…" or { url, credit } → { url, credit }.
const photoEntry = (p) => (typeof p === "string" ? { url: p, credit: "" } : { url: p?.url, credit: p?.credit || "" });

function creditsFor(sample, photoMap) {
  const credits = (photoMap?.[sample.key] || []).map((p) => photoEntry(p).credit).filter(Boolean);
  return credits.length ? ` Photo${credits.length > 1 ? "s" : ""}: ${[...new Set(credits)].join("; ")}.` : "";
}

function photosFor(sample, photoMap) {
  if (photoMap) {
    const entries = photoMap[sample.key];
    if (!Array.isArray(entries) || entries.length === 0) fail(`--photos has no photos for "${sample.key}".`);
    return entries.map(photoEntry).map(({ url }, i) => {
      if (!/^https:\/\//.test(url)) fail(`Photo for "${sample.key}" is not an https URL: ${url}`);
      // A Cloudinary URL carries its public_id after /upload/(v123/); anything else gets a stable stand-in.
      const m = url.match(/\/upload\/(?:v\d+\/)?(.+?)\.[a-z0-9]+$/i);
      return { public_id: m ? m[1] : `samples/uae/${sample.key}-${i + 1}`, url };
    });
  }
  return [{ public_id: `samples/uae/${sample.key}-placeholder`, url: PLACEHOLDER }];
}

function table(rows) {
  const w = Math.max(...rows.map(([k]) => k.length));
  for (const [k, v] of rows) console.log(`  ${k.padEnd(w)}  ${v}`);
}

// ---------------------------------------------------------------- main
async function main() {
  const uri = resolveUri();
  const hosts = describeUri(uri);
  const local = hosts.every(isLocalHost);

  mongoose.set("autoIndex", false);
  mongoose.set("autoCreate", false);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000, family: 4 });
  const dbName = mongoose.connection.name;

  console.log(`\nDatabase: ${dbName} on ${hosts.join(", ")}${local ? " (this machine)" : ""}`);
  console.log(`Mode:     ${APPLY ? "APPLY (writes)" : "dry run (no writes)"}${args.remove ? ", remove samples" : ""}`);

  if (APPLY && !local && args.confirm !== dbName) {
    fail(`Writing to a remote database needs --confirm=${dbName}.`);
  }

  const { Property } = await import(pathToFileURL(path.join(ROOT, "models", "propertyModel.js")).href);
  const { User } = await import(pathToFileURL(path.join(ROOT, "models", "userModel.js")).href);
  const { Builder } = await import(pathToFileURL(path.join(ROOT, "models", "builderModel.js")).href);
  const SAMPLE_FILTER = { is_sample: true, country: "AE" };

  // ---- remove
  if (args.remove) {
    const existing = await Property.find(SAMPLE_FILTER).select("title address.city").lean();
    console.log(`\nSample UAE listings found: ${existing.length}`);
    for (const p of existing) console.log(`  - ${p.title} (${p.address?.city}) ${p._id}`);

    // Sample builders go too, unless a real listing has been linked to one since.
    const sampleBuilders = await Builder.find({ is_sample: true }).select("name").lean();
    const inUse = new Set(
      (await Property.distinct("builder", {
        builder: { $in: sampleBuilders.map((b) => b._id) },
        _id: { $nin: existing.map((p) => p._id) },
      })).map(String),
    );
    const removableBuilders = sampleBuilders.filter((b) => !inUse.has(String(b._id)));
    console.log(`\nSample builders found: ${sampleBuilders.length}`);
    for (const b of sampleBuilders) {
      console.log(`  - ${b.name} ${b._id}${inUse.has(String(b._id)) ? "  (kept: a non-sample listing uses it)" : ""}`);
    }

    if (APPLY && (existing.length || removableBuilders.length)) {
      const { deletedCount } = await Property.deleteMany({ _id: { $in: existing.map((p) => p._id) }, ...SAMPLE_FILTER });
      const { deletedCount: buildersDeleted } = await Builder.deleteMany({
        _id: { $in: removableBuilders.map((b) => b._id) },
        is_sample: true,
      });
      console.log(`\nDeleted ${deletedCount} listing${deletedCount === 1 ? "" : "s"} and ${buildersDeleted} builder${buildersDeleted === 1 ? "" : "s"}.`);
    } else if (existing.length || removableBuilders.length) {
      console.log("\nDry run: nothing deleted. Add --apply to delete them.");
    }
    return;
  }

  // ---- builders: reuse sample builders by name, create the missing ones
  const builderByKey = {};
  const buildersToCreate = [];
  for (const b of SAMPLE_BUILDERS) {
    const found = await Builder.findOne({ name: b.name }).select("name is_sample").lean();
    if (found && !found.is_sample) fail(`A real builder is already called "${b.name}"; rename the sample.`);
    if (found) builderByKey[b.key] = found;
    else buildersToCreate.push(b);
  }
  console.log("");
  table(SAMPLE_BUILDERS.map((b) => [b.name, builderByKey[b.key] ? "exists, reuse" : "create"]));

  // ---- plan
  const existingSamples = await Property.find({ ...SAMPLE_FILTER, title: { $in: SAMPLES.map((s) => s.title) } })
    .select("title builder")
    .lean();
  const existingTitles = new Set(existingSamples.map((p) => p.title));
  const toInsert = SAMPLES.filter((s) => !existingTitles.has(s.title));
  // Existing samples without a builder get linked to theirs.
  const toLink = existingSamples.filter((p) => !p.builder);

  // ---- photos (only needed for listings still to insert)
  let photoMap = null;
  if (!toInsert.length) {
    // nothing to insert
  } else if (typeof args.photos === "string") {
    photoMap = JSON.parse(fs.readFileSync(path.resolve(args.photos), "utf8"));
  } else if (args["placeholder-photos"]) {
    if (!local) fail("--placeholder-photos is for this machine only; give --photos=<file.json> for a remote database.");
  } else {
    console.log(`\nPhoto keys for --photos: ${SAMPLES.map((s) => s.key).join(", ")}`);
    fail("Give --photos=<file.json> (licensed photos), or --placeholder-photos on this machine.");
  }

  // ---- owner
  const owner = typeof args.owner === "string"
    ? await User.findById(args.owner).select("username role").lean()
    : await User.findOne({ role: "admin" }).sort({ createdAt: 1 }).select("username role").lean();
  if (!owner) fail(args.owner ? `No user ${args.owner}.` : "No admin user found; pass --owner=<user id>.");
  console.log(`Owner:    ${owner.username || "(no name)"} (${owner._id}, ${owner.role})`);

  console.log("");
  const linkTitles = new Set(toLink.map((p) => p.title));
  table(SAMPLES.map((s) => [
    s.key,
    `${existingTitles.has(s.title) ? (linkTitles.has(s.title) ? "exists, link builder" : "exists, skip") : "insert"} · ${s.address.city} · AED ${s.price.toLocaleString("en-AE")}`,
  ]));

  // Builders are created first (on --apply), so listings can point at them.
  // In a dry run new builders get a placeholder id, only for validation.
  const newBuilders = buildersToCreate.map((b) => new Builder({
    name: b.name,
    city: b.city,
    state: b.state,
    description: b.description,
    logo: builderLogo(b.key),
    is_sample: true,
  }));
  for (const d of newBuilders) await d.validate();
  newBuilders.forEach((d, i) => { builderByKey[buildersToCreate[i].key] = d; });
  const builderRef = (key) => ({ builder: builderByKey[key]._id, builder_name: builderByKey[key].name });

  const docs = toInsert.map(({ key, builder, ...s }) => {
    const photos = photosFor({ key, ...s }, photoMap);
    return new Property({
      ...s,
      ...builderRef(builder),
      address: { ...s.address, pincode: "" },
      square_feet: s.covered_area,
      property_category: "residential",
      price_unit: "sqft",
      description: DESCRIPTION + creditsFor({ key, ...s }, photoMap),
      status: "available",
      posted_by_type: "agent",
      photos,
      has_photos: photos.length > 0,
      country: "AE",
      is_sample: true,
      show_rera: false,
      uploaded_by: owner._id,
    });
  });
  // Validate everything before writing anything.
  for (const d of docs) await d.validate();
  console.log(
    `\nValidated ${newBuilders.length} new builder${newBuilders.length === 1 ? "" : "s"}, ` +
      `${docs.length} new listing${docs.length === 1 ? "" : "s"}, ${toLink.length} to link.`,
  );

  if (!APPLY) {
    console.log("Dry run: nothing written. Add --apply to write.");
    return;
  }
  if (!newBuilders.length && !docs.length && !toLink.length) {
    console.log("Nothing to do.");
    return;
  }
  const createdBuilders = newBuilders.length ? await Builder.insertMany(newBuilders, { ordered: true }) : [];
  const inserted = docs.length ? await Property.insertMany(docs, { ordered: true }) : [];
  let linked = 0;
  for (const p of toLink) {
    const sample = SAMPLES.find((s) => s.title === p.title);
    const { modifiedCount } = await Property.updateOne(
      { _id: p._id, ...SAMPLE_FILTER, builder: { $in: [null] } },
      { $set: builderRef(sample.builder) },
      { runValidators: false },
    );
    linked += modifiedCount;
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const file = path.join(OUT_DIR, `${new Date().toISOString().replace(/[:.]/g, "-")}-${dbName}-uae-samples.json`);
  fs.writeFileSync(
    file,
    JSON.stringify(
      {
        listings: inserted.map((d) => String(d._id)),
        builders: createdBuilders.map((d) => String(d._id)),
        linked: toLink.map((p) => String(p._id)),
      },
      null,
      2,
    ),
  );
  console.log(
    `Created ${createdBuilders.length} builder${createdBuilders.length === 1 ? "" : "s"}, ` +
      `inserted ${inserted.length} listing${inserted.length === 1 ? "" : "s"}, linked ${linked}. ` +
      `Ids saved to ${path.relative(ROOT, file)}.`,
  );
  console.log("They stay hidden from visitors until Admin → Settings → \"Show sample listings\" is on.");
}

main()
  .catch((e) => {
    const msg = String(e?.message || e).replace(/mongodb(\+srv)?:\/\/[^\s"']+/g, "mongodb://***");
    console.error(`\n✖ ${e?.name || "Error"}: ${msg}\n`);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
