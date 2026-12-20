// Old unprefixed listing URL: a listing belongs to one country, so this
// redirects permanently to /<its country>/property/<id>. The page itself is
// pages/[cc]/property/[id].js (Phase 4c).
export default function PropertyRedirect() {
  return null;
}

export async function getServerSideProps(ctx) {
  const { connectDB } = await import("@/lib/db");
  const { Property } = await import("@/models/propertyModel");
  const { countryPath } = await import("@/lib/countryRoutes");
  const { requestCountry } = await import("@/lib/countryPage");
  const id = String(ctx.params.id);
  const qs = ctx.resolvedUrl.includes("?") ? ctx.resolvedUrl.slice(ctx.resolvedUrl.indexOf("?")) : "";

  let country = null;
  try {
    await connectDB();
    if (/^[a-f0-9]{24}$/i.test(id)) {
      const doc = await Property.findById(id).select("country").lean();
      // Listings saved before countries existed are India's.
      if (doc) country = doc.country || "IN";
    }
  } catch (error) {
    console.error("Property redirect:", error.message);
  }
  if (country) {
    return { redirect: { destination: countryPath(country, `/property/${id}`) + qs, permanent: true } };
  }
  // Unknown or not found: the visitor's country shows its "not found" page.
  return { redirect: { destination: countryPath(requestCountry(ctx), `/property/${id}`) + qs, permanent: false } };
}
