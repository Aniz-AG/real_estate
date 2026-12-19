#!/usr/bin/env node
/*
 * Phase 1 backfill: countries, Property.country / show_rera / is_sample,
 * User.country, and the country indexes. See docs/REVAMP_PLAN.md §1.5.
 *
 *   node scripts/migrations/2026-12-country-backfill.mjs                 dry run (default): counts only
 *   node scripts/migrations/2026-12-country-backfill.mjs --apply         write
 *   node scripts/migrations/2026-12-country-backfill.mjs --rollback=<ids.json> [--apply]
 *
 * Options
 *   --uri=<mongodb uri>   Database to use. Default: MONGO_URI from the environment or .env.
 *   --confirm=<db name>   Required with --apply when the host isn't this machine,
 *                         e.g. --confirm=realestate for production.
 *
 * Safety
 *   - Every write is guarded by `$exists: false`, so a second run changes nothing.
 *   - Before writing, the _ids it is about to touch are saved to
 *     scripts/migrations/out/<timestamp>-ids.json. --rollback=<that file> undoes
 *     exactly those writes (and is itself a dry run unless --apply is given).
 *   - Nothing is deleted or re-created; listings are only given missing fields.
 *   - Take a mongodump first. Needs Node 22.12 or newer.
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

// ---------------------------------------------------------------- arguments
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const m = a.match(/^--([^=]+)(?:=(.*))?$/);
    if (!m) fail(`Unknown argument: ${a}`);
    return [m[1], m[2] ?? true];
  }),
);
const known = new Set(["apply", "uri", "confirm", "rollback", "dry-run"]);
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

// ---------------------------------------------------------------- helpers
const slugify = (s) =>
  String(s).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const sameKey = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const NEW_PROPERTY_INDEXES = [
  { country: 1, "address.city": 1, createdAt: -1 },
  { country: 1, is_featured: 1, status: 1 },
  { country: 1, is_project: 1 },
];

function table(rows) {
  const w = Math.max(...rows.map(([k]) => k.length));
  for (const [k, v] of rows) console.log(`  ${k.padEnd(w)}  ${v}`);
}

async function missingIndexes(collection, keys) {
  let existing = [];
  try {
    existing = await collection.indexes();
  } catch (e) {
    if (e.codeName !== "NamespaceNotFound") throw e;
  }
  return keys.filter((k) => !existing.some((ix) => sameKey(ix.key, k)));
}

// ---------------------------------------------------------------- main
async function main() {
  const uri = resolveUri();
  const hosts = describeUri(uri);
  const local = hosts.every(isLocalHost);

  // Nothing may be written in a dry run: no automatic index builds or
  // collection creation when models load.
  mongoose.set("autoIndex", false);
  mongoose.set("autoCreate", false);

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000, family: 4 });
  const db = mongoose.connection.db;
  const dbName = mongoose.connection.name;

  console.log(`\nDatabase: ${dbName} on ${hosts.join(", ")}${local ? " (this machine)" : ""}`);
  console.log(`Mode:     ${APPLY ? "APPLY (writes)" : "dry run (no writes)"}${args.rollback ? ", rollback" : ""}`);

  if (APPLY && !local && args.confirm !== dbName) {
    fail(`Refusing to write to a remote database without --confirm=${dbName}. Take a mongodump first.`);
  }

  try {
    if (args.rollback) await rollback(db, dbName, hosts);
    else await backfill(db, dbName, hosts);
  } finally {
    await mongoose.disconnect();
  }
}

async function backfill(db, dbName, hosts) {
  const properties = db.collection("properties");
  const users = db.collection("users");
  const countries = db.collection("countries");

  const { COUNTRY_DEFAULTS } = await import(pathToFileURL(path.join(ROOT, "lib", "countries.js")).href);
  const { INDIA_CITIES } = await import(pathToFileURL(path.join(ROOT, "lib", "indiaCities.js")).href);
  const { Country } = await import(pathToFileURL(path.join(ROOT, "models", "countryModel.js")).href);

  // ---- 1. What is there now
  const missing = (field) => ({ [field]: { $exists: false } });
  const [propTotal, propNoCountry, propNoShowRera, propNoSample, userTotal, userNoCountry] = await Promise.all([
    properties.countDocuments({}),
    properties.countDocuments(missing("country")),
    properties.countDocuments(missing("show_rera")),
    properties.countDocuments(missing("is_sample")),
    users.countDocuments({}),
    users.countDocuments(missing("country")),
  ]);
  const byCountry = await properties
    .aggregate([{ $group: { _id: { $ifNull: ["$country", "(none)"] }, n: { $sum: 1 } } }, { $sort: { _id: 1 } }])
    .toArray();
  const existingCodes = (await countries.find({}, { projection: { code: 1 } }).toArray()).map((c) => c.code);
  const codesToInsert = Object.keys(COUNTRY_DEFAULTS).filter((c) => !existingCodes.includes(c));
  const propIndexesToBuild = await missingIndexes(properties, NEW_PROPERTY_INDEXES);
  const countryIndexToBuild = (await missingIndexes(countries, [{ code: 1 }])).length > 0;

  // India listings whose pincode fails the new rule (6 digits). They aren't
  // touched here, but saving one from the admin would now be refused.
  const badPincodes = await properties
    .find(
      {
        country: { $in: ["IN", null] },
        $or: [{ "address.pincode": { $exists: false } }, { "address.pincode": { $not: /^\s*\d{6}\s*$/ } }],
      },
      { projection: { title: 1, "address.pincode": 1, "address.city": 1 } },
    )
    .limit(50)
    .toArray();

  console.log("\nNow");
  table([
    ["properties", propTotal],
    ["  by country", byCountry.map((r) => `${r._id}: ${r.n}`).join(", ") || "-"],
    ["  without country", propNoCountry],
    ["  without show_rera", propNoShowRera],
    ["  without is_sample", propNoSample],
    ["users", userTotal],
    ["  without country", userNoCountry],
    ["countries", existingCodes.length ? existingCodes.join(", ") : "(none)"],
    ["India pincodes not 6 digits", badPincodes.length],
  ]);
  for (const p of badPincodes) {
    console.log(`    ${p._id}  "${p.address?.pincode ?? ""}"  ${p.title || ""} (${p.address?.city || "?"})`);
  }

  console.log("\nPlan");
  table([
    ["insert countries", codesToInsert.length ? codesToInsert.join(", ") : "none (already there)"],
    ["properties: set country = IN", propNoCountry],
    ["properties: set show_rera = false", propNoShowRera],
    ["properties: set is_sample = false", propNoSample],
    ["users: set country = IN", userNoCountry],
    [
      "build indexes",
      [
        ...(countryIndexToBuild ? ["countries {code:1} unique"] : []),
        ...propIndexesToBuild.map((k) => `properties ${JSON.stringify(k)}`),
      ].join("; ") || "none (already there)",
    ],
  ]);

  const nothingToDo =
    !codesToInsert.length && !propNoCountry && !propNoShowRera && !propNoSample && !userNoCountry &&
    !propIndexesToBuild.length && !countryIndexToBuild;

  if (!APPLY) {
    console.log(`\nDry run: nothing was written.${nothingToDo ? " (Nothing to do, either.)" : " Re-run with --apply to write."}\n`);
    return;
  }
  if (nothingToDo) {
    console.log("\nNothing to do: already backfilled.\n");
    return;
  }

  // ---- 2. Build and validate the country documents before touching anything
  const now = new Date();
  const countryDocs = [];
  for (const code of codesToInsert) {
    const d = COUNTRY_DEFAULTS[code];
    const cities =
      code === "IN"
        ? INDIA_CITIES.map((c) => ({ name: c.name, region: c.state, slug: slugify(c.name) }))
        : code === "AE"
          ? [
              ["Dubai", "Dubai"],
              ["Abu Dhabi", "Abu Dhabi"],
              ["Sharjah", "Sharjah"],
              ["Ajman", "Ajman"],
              ["Ras Al Khaimah", "Ras Al Khaimah"],
              ["Fujairah", "Fujairah"],
              ["Umm Al Quwain", "Umm Al Quwain"],
            ].map(([name, region]) => ({ name, region, slug: slugify(name) }))
          : [];
    const doc = new Country({ ...d, cities });
    try {
      await doc.validate();
    } catch (err) {
      fail(`Country ${code} does not validate: ${err.message}`);
    }
    countryDocs.push({ ...doc.toObject(), createdAt: now, updatedAt: now });
  }

  // ---- 3. Save what is about to change, before changing it
  const ids = async (coll, field) =>
    (await coll.find(missing(field), { projection: { _id: 1 } }).toArray()).map((d) => d._id);
  const touched = {
    script: "2026-12-country-backfill",
    db: dbName,
    hosts,
    at: now.toISOString(),
    before: { properties: propTotal, users: userTotal },
    property_country: await ids(properties, "country"),
    property_show_rera: await ids(properties, "show_rera"),
    property_is_sample: await ids(properties, "is_sample"),
    user_country: await ids(users, "country"),
    countries_inserted: [],
    indexes_built: [],
  };
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const stamp = now.toISOString().replace(/[:.]/g, "-");
  const idsFile = path.join(OUT_DIR, `${stamp}-${dbName}-ids.json`);
  const save = () => fs.writeFileSync(idsFile, JSON.stringify(touched, null, 2));
  save();
  console.log(`\nSaved the ids to touch: ${path.relative(ROOT, idsFile)}`);

  // ---- 4. Write. Each update is limited to the saved ids and still guarded,
  // so a listing created meanwhile (or a second run) is never overwritten.
  for (const doc of countryDocs) {
    const r = await countries.updateOne({ code: doc.code }, { $setOnInsert: doc }, { upsert: true });
    if (r.upsertedCount) touched.countries_inserted.push(doc.code);
  }
  save();

  const set = async (coll, list, field, value) =>
    list.length
      ? (await coll.updateMany({ _id: { $in: list }, ...missing(field) }, { $set: { [field]: value } })).modifiedCount
      : 0;
  const written = {
    "properties.country": await set(properties, touched.property_country, "country", "IN"),
    "properties.show_rera": await set(properties, touched.property_show_rera, "show_rera", false),
    "properties.is_sample": await set(properties, touched.property_is_sample, "is_sample", false),
    "users.country": await set(users, touched.user_country, "country", "IN"),
  };

  if (countryIndexToBuild) {
    touched.indexes_built.push({ collection: "countries", name: await countries.createIndex({ code: 1 }, { unique: true }) });
  }
  for (const key of propIndexesToBuild) {
    touched.indexes_built.push({ collection: "properties", name: await properties.createIndex(key) });
  }
  save();

  console.log("\nWritten");
  table([
    ["countries inserted", touched.countries_inserted.join(", ") || "none"],
    ...Object.entries(written),
    ["indexes built", touched.indexes_built.map((i) => `${i.collection}.${i.name}`).join(", ") || "none"],
  ]);

  // ---- 5. Check
  const [propAfter, inAfter, stillMissing, usersAfter, usersMissing] = await Promise.all([
    properties.countDocuments({}),
    properties.countDocuments({ country: "IN" }),
    properties.countDocuments({ $or: [missing("country"), missing("show_rera"), missing("is_sample")] }),
    users.countDocuments({}),
    users.countDocuments(missing("country")),
  ]);
  const inBefore = byCountry.find((r) => r._id === "IN")?.n || 0;
  const checks = [
    ["property total unchanged", propAfter === propTotal, `${propTotal} → ${propAfter}`],
    ["IN listings = before + backfilled", inAfter === inBefore + written["properties.country"], `${inBefore} + ${written["properties.country"]} = ${inAfter}`],
    ["no listing missing a new field", stillMissing === 0, String(stillMissing)],
    ["user total unchanged", usersAfter === userTotal, `${userTotal} → ${usersAfter}`],
    ["no user missing country", usersMissing === 0, String(usersMissing)],
  ];
  console.log("\nChecks");
  for (const [name, ok, detail] of checks) console.log(`  ${ok ? "✔" : "✖"} ${name}  (${detail})`);
  if (checks.some(([, ok]) => !ok)) {
    fail(
      "A check failed. If a listing or user was created during the run, run the script again; " +
        `otherwise roll back with --rollback=${path.relative(ROOT, idsFile)} --apply.`,
    );
  }
  console.log("\nDone. Running it again will change nothing.\n");
}

async function rollback(db, dbName, hosts) {
  const file = path.resolve(ROOT, String(args.rollback));
  if (!fs.existsSync(file)) fail(`No such file: ${file}`);
  const t = JSON.parse(fs.readFileSync(file, "utf8"));
  if (t.script !== "2026-12-country-backfill") fail("That file wasn't written by this script.");
  if (t.db !== dbName) fail(`That file is for database "${t.db}", but this is "${dbName}".`);

  const oid = (list) => list.map((id) => (typeof id === "string" && /^[a-f0-9]{24}$/i.test(id) ? new mongoose.Types.ObjectId(id) : id));
  const props = db.collection("properties");
  const users = db.collection("users");
  const plan = [
    // Only values this script would have written, so later edits are kept.
    [props, oid(t.property_country), { country: "IN" }, "country", "properties.country"],
    [props, oid(t.property_show_rera), { show_rera: false }, "show_rera", "properties.show_rera"],
    [props, oid(t.property_is_sample), { is_sample: false }, "is_sample", "properties.is_sample"],
    [users, t.user_country, { country: "IN" }, "country", "users.country"],
  ];

  console.log(`\nRolling back ${path.relative(ROOT, file)} (written ${t.at})`);
  const rows = [];
  for (const [coll, list, match, field, label] of plan) {
    const filter = { _id: { $in: list }, ...match };
    if (APPLY) {
      const r = list.length ? await coll.updateMany(filter, { $unset: { [field]: "" } }) : { modifiedCount: 0 };
      rows.push([`${label} unset`, r.modifiedCount]);
    } else {
      rows.push([`${label} would unset`, list.length ? await coll.countDocuments(filter) : 0]);
    }
  }
  const codes = t.countries_inserted || [];
  if (APPLY && codes.length) {
    const countries = db.collection("countries");
    await countries.deleteMany({ code: { $in: codes } });
    // The collection only exists because of this run if nothing else is in it.
    if ((await countries.countDocuments({})) === 0) await countries.drop().catch(() => {});
  }
  rows.push([`countries ${APPLY ? "removed" : "would remove"}`, codes.join(", ") || "none"]);
  for (const ix of t.indexes_built || []) {
    if (APPLY) await db.collection(ix.collection).dropIndex(ix.name).catch(() => {});
    rows.push([`index ${APPLY ? "dropped" : "would drop"}`, `${ix.collection}.${ix.name}`]);
  }
  table(rows);
  console.log(
    APPLY
      ? "\nRolled back. Note: the app rebuilds the indexes on its next start if the Phase 1 code is deployed.\n"
      : "\nDry run: nothing was written. Add --apply to roll back.\n",
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
