// Listing and builder URLs for search engines, built per request from the
// database (the static sitemap from next-sitemap only knows the fixed pages).
// Listed in robots.txt via next-sitemap.config.js. Sample listings are never
// included, whether or not the site shows them.
import { connectDB } from "@/lib/db";
import { Property } from "@/models/propertyModel";
import { Builder } from "@/models/builderModel";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://vskestates.com").replace(/\/$/, "");

const escapeXml = (s) =>
  String(s).replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]);

function urlEntry(loc, lastmod, priority) {
  return [
    "<url>",
    `<loc>${escapeXml(loc)}</loc>`,
    lastmod ? `<lastmod>${new Date(lastmod).toISOString()}</lastmod>` : "",
    "<changefreq>weekly</changefreq>",
    `<priority>${priority}</priority>`,
    "</url>",
  ].join("");
}

export async function getServerSideProps({ res }) {
  let entries = [];
  try {
    await connectDB();
    const [properties, builders] = await Promise.all([
      Property.find({ status: "available", is_sample: { $ne: true } }).select("_id updatedAt").sort({ updatedAt: -1 }).lean(),
      Builder.find({ is_sample: { $ne: true } }).select("_id updatedAt").lean(),
    ]);
    entries = [
      ...properties.map((p) => urlEntry(`${SITE_URL}/property/${p._id}`, p.updatedAt, 0.8)),
      ...builders.map((b) => urlEntry(`${SITE_URL}/builders/${b._id}`, b.updatedAt, 0.6)),
    ];
  } catch (error) {
    console.error("server-sitemap: database unavailable:", error.message);
  }

  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
  res.write(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join("")}</urlset>`,
  );
  res.end();
  return { props: {} };
}

// Never rendered: getServerSideProps has already written the response.
export default function ServerSitemap() {
  return null;
}
