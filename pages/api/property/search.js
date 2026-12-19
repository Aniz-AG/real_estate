import { connectDB } from "@/lib/db";
import { Property } from "@/models/propertyModel";
import { User } from "@/models/userModel";
import { Builder } from "@/models/builderModel";
import { asyncHandler, verifyToken } from "@/lib/helpers";
import * as cookie from "cookie";
import { toPublicProperties } from "@/lib/publicProperty";
import { getListingSettings } from "@/lib/listingSettings";
import { buildSearchQuery, publicScope } from "@/lib/propertySearch";
import { countryFromRequest } from "@/lib/requestCountry";

export default async function handler(req, res) {
  await connectDB();

  if (req.method === "POST") {
    return searchProperties(req, res);
  }

  res.status(405).json({ success: false, message: "Method not allowed" });
}

const searchProperties = asyncHandler(async (req, res) => {
  const { city, property_type, bhk_type, usage_type, minPrice, maxPrice } =
    req.body;

  const recordSearchActivity = async () => {
    const cookies = cookie.parse(req.headers.cookie || "");
    const token =
      cookies.token || req.headers.authorization?.replace("Bearer ", "");
    if (!token) return;
    const decoded = verifyToken(token);
    if (!decoded?.userId) return;

    const entry = {
      city: city || null,
      property_type: property_type || null,
      bhk_type: bhk_type || null,
      min_price: minPrice ? Number(minPrice) : null,
      max_price: maxPrice ? Number(maxPrice) : null,
      usage_type: usage_type || null,
      created_at: new Date(),
    };

    await User.updateOne(
      { _id: decoded.userId },
      {
        $set: { last_seen: new Date(), last_search_at: new Date() },
        $push: {
          search_history: {
            $each: [entry],
            $slice: -30,
          },
        },
      },
    );
  };

  // The filter itself lives in lib/propertySearch.js (shared with Phase 7).
  // Only listings of the request's country, and no hidden samples.
  const listingSettings = await getListingSettings();
  const { filter, sort, page: pageNumber, perPage, skip } = buildSearchQuery(
    req.body,
    publicScope(countryFromRequest(req), listingSettings),
  );

  recordSearchActivity().catch(() => {});

  // The total lets the UI say "Showing 13–24 of 48" and number its pages.
  const [results, total] = await Promise.all([
    Property.find(filter)
      .populate("uploaded_by", "username email photo city state")
      .populate("builder")
      .sort(sort)
      .skip(skip)
      .limit(perPage + 1), // Fetch one extra to determine hasMore
    Property.countDocuments(filter),
  ]);

  const hasMore = results.length > perPage;
  const properties = hasMore ? results.slice(0, perPage) : results;

  res.status(200).json({
    success: true,
    message: "Properties fetched successfully",
    properties: toPublicProperties(properties, listingSettings),
    count: properties.length,
    total,
    totalPages: Math.max(1, Math.ceil(total / perPage)),
    page: pageNumber,
    perPage,
    hasMore,
  });
});
