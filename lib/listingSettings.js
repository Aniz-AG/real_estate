// Server-only: the site settings that decide what public listing APIs show,
// read once and cached briefly so every listing request doesn't re-read them.
// Admin writes that change the answer call invalidateListingSettings().
import { SiteSettings } from "@/models/siteSettingsModel";
import { Property } from "@/models/propertyModel";
import { cached, cacheDeleteByPrefix } from "@/lib/cache";

const PREFIX = "listing-settings:";
const TTL_MS = 30 * 1000;

export function getListingSettings() {
  return cached(`${PREFIX}settings`, TTL_MS, async () => {
    const s = await SiteSettings.findOne().select("rera_mode show_sample_listings").lean();
    return {
      rera_mode: s?.rera_mode === "hidden" ? "hidden" : "per_property",
      show_sample_listings: Boolean(s?.show_sample_listings),
    };
  });
}

// Does at least one listing show its RERA number right now? Drives the copy
// that promises RERA details, so it never promises what isn't on the site.
export async function getReraOnListings() {
  const settings = await getListingSettings();
  if (settings.rera_mode !== "per_property") return false;
  return cached(`${PREFIX}rera-on-listings`, TTL_MS, async () =>
    Boolean(await Property.exists({ show_rera: true, rera_number: { $nin: [null, ""] } })),
  );
}

export function invalidateListingSettings() {
  cacheDeleteByPrefix(PREFIX);
}
