import { connectDB } from "@/lib/db";
import { Property } from "@/models/propertyModel";
import { Builder } from "@/models/builderModel";
import { literalRegExp } from "@/lib/sanitize";
import { toPublicProperties } from "@/lib/publicProperty";
import { getListingSettings } from "@/lib/listingSettings";
import { publicScope } from "@/lib/propertySearch";
import { countryFromRequest } from "@/lib/requestCountry";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res
      .status(405)
      .json({ success: false, message: "Method not allowed" });
  }

  await connectDB();

  try {
    const { city, limit = 12, page = 1 } = req.query;
    const parsedLimit = Math.min(Math.max(parseInt(limit) || 12, 1), 30);
    const parsedPage = Math.max(parseInt(page) || 1, 1);
    const skip = (parsedPage - 1) * parsedLimit;

    // This country's projects only, no hidden samples.
    const listingSettings = await getListingSettings();
    const query = {
      status: "available",
      is_project: true,
      ...publicScope(countryFromRequest(req), listingSettings),
    };
    if (city) {
      query["address.city"] = { $regex: literalRegExp(city, { exact: true }) };
    }

    const projects = await Property.find(query)
      .sort({ is_premium: -1, createdAt: -1 })
      .skip(skip)
      .limit(parsedLimit)
      .select("-description -amenities")
      .populate("uploaded_by", "username phone")
      .populate("builder");

    res.status(200).json({
      success: true,
      projects: toPublicProperties(projects, listingSettings),
      page: parsedPage,
      perPage: parsedLimit,
      count: projects.length,
    });
  } catch (error) {
    console.error("Fetch projects error:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch projects",
    });
  }
}
