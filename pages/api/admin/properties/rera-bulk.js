import { connectDB } from "@/lib/db";
import { Property } from "@/models/propertyModel";
import { withAuth } from "@/lib/middleware";
import { getListingSettings, invalidateListingSettings } from "@/lib/listingSettings";

// Listings that have a RERA number on file.
const HAS_NUMBER = { rera_number: { $nin: [null, ""] } };

// GET  → how many listings have a number, and how many of those show it.
// POST → show the number on every listing that has one.
async function handler(req, res) {
  await connectDB();

  if (req.method === "GET") {
    const [withNumber, shown, settings] = await Promise.all([
      Property.countDocuments(HAS_NUMBER),
      Property.countDocuments({ ...HAS_NUMBER, show_rera: true }),
      getListingSettings(),
    ]);
    return res.status(200).json({ success: true, withNumber, shown, rera_mode: settings.rera_mode });
  }

  if (req.method === "POST") {
    try {
      const result = await Property.updateMany(
        { ...HAS_NUMBER, show_rera: { $ne: true } },
        { $set: { show_rera: true } },
      );
      invalidateListingSettings();
      return res.status(200).json({
        success: true,
        updated: result.modifiedCount,
        message: `RERA number now shown on ${result.modifiedCount} more listing${result.modifiedCount === 1 ? "" : "s"}`,
      });
    } catch (error) {
      console.error("RERA bulk update error:", error);
      return res.status(500).json({ success: false, message: "Failed to update listings" });
    }
  }

  res.status(405).json({ success: false, message: "Method not allowed" });
}

export default withAuth(handler, true); // Admin only
