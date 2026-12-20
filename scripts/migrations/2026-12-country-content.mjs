#!/usr/bin/env node
/*
 * Saves each country's Explore International text (lib/countryContent.js,
 * approved by the owner as written on 2026-12-20) into countries.content, so
 * it lives in the database and is edited from /admin/countries from now on.
 *
 *   node scripts/migrations/2026-12-country-content.mjs            dry run (default)
 *   node scripts/migrations/2026-12-country-content.mjs --apply    write
 *
 * Options
 *   --uri=<mongodb uri>   Database to use. Default: MONGO_URI from the environment or .env.
 *   --confirm=<db name>   Required with --apply when the host isn't this machine,
 *                         e.g. --confirm=realestate for production.
 *   --rollback            Removes `content` again, but only where it still equals
 *                         the text this script writes (an admin edit is kept).
 *
 * Safety: only countries without saved content are written, so a second run
 * changes nothing and text saved on /admin/countries is never overwritten.
 * The banner is left empty (the page keeps using a listing photo).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import mongoose from "mongoose";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

function fail(msg) {
  console.error(`\n✖ ${msg}\n`);
  process.exit(1);
}

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const m = a.match(/^--([^=]+)(?:=(.*))?$/);
    if (!m) fail(`Unknown argument: ${a}`);
    return [m[1], m[2] ?? true];
  }),
);
for (const k of Object.keys(args)) if (!["apply", "uri", "confirm", "rollback"].includes(k)) fail(`Unknown option --${k}`);
const APPLY = Boolean(args.apply);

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
  const hostPart = uri.replace(/^mongodb(\+srv)?:\/\//, "").replace(/^[^@/]*@/, "").split("/")[0].split("?")[0];
  return hostPart.split(",").map((h) => h.replace(/:\d+$/, ""));
}
const isLocalHost = (h) => ["localhost", "127.0.0.1", "::1", "[::1]"].includes(h);

const { COUNTRY_CONTENT } = await import(pathToFileURL(path.join(ROOT, "lib", "countryContent.js")).href);

// What gets saved: the four text fields; banner empty.
const contentFor = (code) => {
  const c = COUNTRY_CONTENT[code];
  return {
    tagline: c.tagline,
    intro: c.intro,
    cta: c.cta,
    facts: c.facts.map(({ label, value }) => ({ label, value })),
    banner: { public_id: "", url: "" },
  };
};
const hasText = (content) =>
  Boolean(content && (content.tagline || content.intro || content.cta || content.facts?.length));

const uri = resolveUri();
const hosts = describeUri(uri);
const local = hosts.every(isLocalHost);
await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
const dbName = mongoose.connection.name;
console.log(`\nDatabase: ${dbName} on ${hosts.join(", ")}${local ? " (this machine)" : ""}`);
console.log(APPLY ? "Mode: APPLY (writing)" : "Mode: dry run (nothing is written)");
if (APPLY && !local && args.confirm !== dbName) {
  await mongoose.disconnect();
  fail(`Refusing to write to a remote database without --confirm=${dbName}.`);
}

const countries = mongoose.connection.db.collection("countries");
let changed = 0;
try {
  for (const code of Object.keys(COUNTRY_CONTENT)) {
    const doc = await countries.findOne({ code }, { projection: { code: 1, content: 1 } });
    if (!doc) {
      console.log(`  ${code}: no country document; skipped (run the Phase 1 backfill first)`);
      continue;
    }
    const wanted = contentFor(code);
    if (args.rollback) {
      const same = JSON.stringify(doc.content) === JSON.stringify(wanted);
      console.log(`  ${code}: ${same ? "remove the saved text" : doc.content ? "text was edited since; kept" : "nothing saved"}`);
      if (same && APPLY) changed += (await countries.updateOne({ code, content: wanted }, { $unset: { content: "" } })).modifiedCount;
      continue;
    }
    if (hasText(doc.content)) {
      console.log(`  ${code}: already has saved text; kept`);
      continue;
    }
    console.log(`  ${code}: save the text (tagline, intro, button, ${wanted.facts.length} facts)`);
    if (APPLY) {
      const res = await countries.updateOne(
        { code, $or: [{ content: { $exists: false } }, { content: null }, { "content.tagline": { $in: ["", null] } }] },
        { $set: { content: wanted, updatedAt: new Date() } },
      );
      changed += res.modifiedCount;
    }
  }
  console.log(APPLY ? `\nDone: ${changed} country document(s) changed.\n` : "\nDry run only. Add --apply to write.\n");
} finally {
  await mongoose.disconnect();
}
