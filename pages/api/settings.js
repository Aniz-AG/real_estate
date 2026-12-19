import { connectDB } from "@/lib/db";
import { SiteSettings } from "@/models/siteSettingsModel";
import { getReraOnListings } from "@/lib/listingSettings";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res
      .status(405)
      .json({ success: false, message: "Method not allowed" });
  }

  await connectDB();

  try {
    const [doc, reraOnListings] = await Promise.all([SiteSettings.findOne(), getReraOnListings()]);
    // rera_on_listings: whether any listing shows a RERA number right now, so
    // copy only promises RERA details when the site actually has them.
    const settings = { ...(doc ? doc.toJSON() : {}), rera_on_listings: reraOnListings };
    res.status(200).json({ success: true, settings });
  } catch (error) {
    console.error("Error fetching settings:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch settings",
    });
  }
}
