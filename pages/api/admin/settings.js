import { connectDB } from "@/lib/db";
import { SiteSettings } from "@/models/siteSettingsModel";
import { withAuth } from "@/lib/middleware";
import { invalidateListingSettings } from "@/lib/listingSettings";

const RERA_MODES = ["per_property", "hidden"];

async function handler(req, res) {
  await connectDB();

  if (req.method === "GET") {
    try {
      const settings = (await SiteSettings.findOne()) || {};
      return res.status(200).json({ success: true, settings });
    } catch (error) {
      console.error("Error fetching settings:", error);
      return res.status(500).json({
        success: false,
        message: error.message || "Failed to fetch settings",
      });
    }
  }

  if (req.method === "PUT") {
    try {
      const {
        address_line,
        city,
        state,
        pincode,
        phone,
        whatsapp,
        email,
        support_email,
        office_hours,
        social,
        show_top_cities,
        rera_mode,
        show_sample_listings,
      } = req.body;

      if (rera_mode !== undefined && !RERA_MODES.includes(rera_mode)) {
        return res.status(400).json({ success: false, message: "Invalid RERA display setting" });
      }
      if (show_sample_listings !== undefined && typeof show_sample_listings !== "boolean") {
        return res.status(400).json({ success: false, message: "Invalid sample listings setting" });
      }

      const settings = await SiteSettings.findOneAndUpdate(
        {},
        {
          address_line,
          city,
          state,
          pincode,
          phone,
          whatsapp,
          email,
          support_email,
          office_hours,
          social,
          show_top_cities,
          // Only when sent, so an older admin page can't reset it.
          ...(rera_mode !== undefined && { rera_mode }),
          ...(show_sample_listings !== undefined && { show_sample_listings }),
        },
        { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
      );
      invalidateListingSettings();

      return res.status(200).json({
        success: true,
        message: "Settings updated successfully",
        settings,
      });
    } catch (error) {
      console.error("Error updating settings:", error);
      return res.status(500).json({
        success: false,
        message: error.message || "Failed to update settings",
      });
    }
  }

  res.status(405).json({ success: false, message: "Method not allowed" });
}

export default withAuth(handler, true); // Admin only
