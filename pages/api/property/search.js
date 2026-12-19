import { connectDB } from "@/lib/db";
import { Property } from "@/models/propertyModel";
import { User } from "@/models/userModel";
import { Builder } from "@/models/builderModel";
import { asyncHandler, verifyToken } from "@/lib/helpers";
import * as cookie from "cookie";
import { asString, literalRegExp } from "@/lib/sanitize";
import { toPublicProperties } from "@/lib/publicProperty";
import { getListingSettings } from "@/lib/listingSettings";

export default async function handler(req, res) {
  await connectDB();

  if (req.method === "POST") {
    return searchProperties(req, res);
  }

  res.status(405).json({ success: false, message: "Method not allowed" });
}

const searchProperties = asyncHandler(async (req, res) => {
  const {
    city,
    state,
    locality,
    property_category,
    property_type,
    bhk_type,
    usage_type,
    minPrice,
    maxPrice,
    minArea,
    maxArea,
    possession_status,
    sale_type,
    posted_since,
    posted_by,
    ownership,
    furnishing,
    amenities,
    facing,
    floor,
    bathrooms,
    bedrooms,
    has_photos,
    has_videos,
    verified_only,
    status,
    sort_by,
    page,
    limit,
  } = req.body;

  const filter = {};
  const landTypes = new Set([
    "plot",
    "land",
    "commercial_land",
    "agricultural_land",
    "farm_house",
  ]);
  let expandedTypes = null;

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

  // Location filters - Use exact case-insensitive match for city to avoid partial matches
  if (city) {
    const escapeRegExp = (value) =>
      value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const cityList = city
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);

    if (cityList.length === 1) {
      filter["address.city"] = {
        $regex: new RegExp(`^${escapeRegExp(cityList[0])}$`, "i"),
      };
    } else if (cityList.length > 1) {
      filter["address.city"] = {
        $in: cityList.map(
          (value) => new RegExp(`^${escapeRegExp(value)}$`, "i"),
        ),
      };
    }
  }
  // Escaped: raw user input as a pattern can hang the database (ReDoS) or 500.
  if (asString(state)) filter["address.state"] = literalRegExp(state);
  if (asString(locality)) filter["address.locality"] = literalRegExp(locality);

  // Scalar filters accept plain strings only, never Mongo operator objects.
  if (asString(property_category)) {
    filter.property_category = asString(property_category);
  }

  // Property type filter (can be comma-separated) with alias expansion
  if (property_type) {
    const aliasMap = {
      flat: [
        "flat",
        "apartment",
        "multistorey_apartment",
        "builder_floor",
        "penthouse",
        "studio_apartment",
      ],
      house: ["house", "villa", "residential_house"],
      plot: ["plot", "land"],
      land: ["plot", "land"],
      shop: ["shop", "showroom"],
      plot_land: ["plot", "land"],
      commercial_office: ["office_space"],
      shops_showrooms: ["shop", "showroom"],
      other_commercial: [
        "warehouse",
        "godown",
        "industrial_building",
        "industrial_shed",
      ],
      agricultural_land: ["agricultural_land"],
      farm_house: ["farm_house"],
    };
    const types = property_type.split(",").filter(Boolean);
    if (types.length > 0) {
      const expanded = new Set();
      types.forEach((type) => {
        if (aliasMap[type]) {
          aliasMap[type].forEach((value) => expanded.add(value));
        } else {
          expanded.add(type);
        }
      });
      expandedTypes = expanded;
      filter.property_type = { $in: Array.from(expanded) };
    }
  }

  // BHK type filter (can be comma-separated)
  if (bhk_type) {
    const bhks = bhk_type.split(",").filter(Boolean);
    if (bhks.length > 0) {
      const expandedList = expandedTypes ? Array.from(expandedTypes) : [];
      const isLandOnly =
        expandedList.length > 0 &&
        expandedList.every((value) => landTypes.has(value));
      if (!isLandOnly) {
        filter.bhk_type = { $in: bhks };
      }
    }
  }

  if (asString(usage_type)) filter.usage_type = asString(usage_type);
  if (asString(status)) filter.status = asString(status);

  // Bedroom/Bathroom filters
  if (bedrooms) filter.nums_bedrooms = { $gte: parseInt(bedrooms) };
  if (bathrooms) {
    const bathroomValues = bathrooms.split(",").filter(Boolean).map(Number);
    if (bathroomValues.length > 0) {
      filter.nums_bathrooms = { $in: bathroomValues };
    }
  }

  // Price range filter — matches if the property's own price range
  // ([price, price_max] for ranged/project listings, or just [price, price]
  // for a single fixed price) overlaps the buyer's requested budget range.
  if (minPrice || maxPrice) {
    const min = minPrice ? parseInt(minPrice) : 0;
    const max = maxPrice ? parseInt(maxPrice) : Number.MAX_SAFE_INTEGER;
    filter.$and = filter.$and || [];
    filter.$and.push(
      { price: { $lte: max } },
      {
        $or: [
          { price_max: { $gte: min } },
          { price_max: { $exists: false }, price: { $gte: min } },
        ],
      },
    );
  }

  // Area range filter
  if (minArea || maxArea) {
    const areaFilter = {};
    if (minArea) areaFilter.$gte = parseInt(minArea);
    if (maxArea) areaFilter.$lte = parseInt(maxArea);
    const expandedList = expandedTypes ? Array.from(expandedTypes) : [];
    const hasExpandedTypes = expandedList.length > 0;
    const hasLandType = expandedList.some((value) => landTypes.has(value));
    const isLandOnly =
      hasExpandedTypes && expandedList.every((value) => landTypes.has(value));
    if (isLandOnly) {
      filter.plot_area = areaFilter;
    } else {
      filter.$or = filter.$or || [];
      filter.$or.push(
        { covered_area: areaFilter },
        { square_feet: areaFilter },
        { carpet_area: areaFilter },
      );
      if (!hasExpandedTypes || hasLandType) {
        filter.$or.push({ plot_area: areaFilter });
      }
    }
  }

  // Possession status filter (can be comma-separated)
  if (possession_status) {
    const statuses = possession_status.split(",").filter(Boolean);
    if (statuses.length > 0) {
      filter.possession_status = { $in: statuses };
    }
  }

  // Sale type filter (can be comma-separated)
  if (sale_type) {
    const types = sale_type.split(",").filter(Boolean);
    if (types.length > 0) {
      filter.sale_type = { $in: types };
    }
  }

  // Posted since filter (days ago)
  if (posted_since && posted_since !== "") {
    const days = parseInt(posted_since);
    const dateThreshold = new Date();
    dateThreshold.setDate(dateThreshold.getDate() - days);
    filter.createdAt = { $gte: dateThreshold };
  }

  // Posted by filter (can be comma-separated)
  if (posted_by) {
    const posters = posted_by.split(",").filter(Boolean);
    if (posters.length > 0) {
      filter.posted_by_type = { $in: posters };
    }
  }

  // Ownership filter (can be comma-separated)
  if (ownership) {
    const ownerships = ownership.split(",").filter(Boolean);
    if (ownerships.length > 0) {
      filter.ownership = { $in: ownerships };
    }
  }

  // Furnishing filter (can be comma-separated)
  if (furnishing) {
    const furnishings = furnishing.split(",").filter(Boolean);
    if (furnishings.length > 0) {
      filter.furnishing = { $in: furnishings };
    }
  }

  // Amenities filter (can be comma-separated)
  if (amenities) {
    const amenityList = amenities.split(",").filter(Boolean);
    if (amenityList.length > 0) {
      amenityList.forEach((amenity) => {
        filter[`amenities.${amenity}`] = true;
      });
    }
  }

  // Facing filter (can be comma-separated)
  if (facing) {
    const facings = facing.split(",").filter(Boolean);
    if (facings.length > 0) {
      filter.facing = { $in: facings };
    }
  }

  // Floor filter (can be comma-separated)
  if (floor) {
    const floors = floor.split(",").filter(Boolean);
    if (floors.length > 0) {
      filter.floor_number = { $in: floors };
    }
  }

  // Has photos filter
  if (has_photos === true || has_photos === "true") {
    filter["photos.0"] = { $exists: true };
  }

  // Has videos filter
  if (has_videos === true || has_videos === "true") {
    filter.video_url = { $exists: true, $ne: "" };
  }

  // Verified only filter
  if (verified_only === true || verified_only === "true") {
    filter.is_verified = true;
  }

  // Determine sort order. "Relevance" (and no sort_by at all) ranks
  // featured/premium listings first, then falls back to recency — distinct
  // from "Most Recent", which is a pure createdAt sort.
  let sortOption = { is_featured: -1, is_premium: -1, createdAt: -1 };
  if (sort_by === "price_low") {
    sortOption = { price: 1 };
  } else if (sort_by === "price_high") {
    sortOption = { price: -1 };
  } else if (sort_by === "newest") {
    sortOption = { createdAt: -1 };
  } else if (sort_by === "rate_low") {
    sortOption = { price_per_sqft: 1 };
  } else if (sort_by === "rate_high") {
    sortOption = { price_per_sqft: -1 };
  }

  const pageNumber = Math.max(parseInt(page || 1), 1);
  const perPage = Math.min(Math.max(parseInt(limit || 12), 1), 50);
  const skip = (pageNumber - 1) * perPage;

  recordSearchActivity().catch(() => {});

  // The total lets the UI say "Showing 13–24 of 48" and number its pages.
  const [results, total, listingSettings] = await Promise.all([
    Property.find(filter)
      .populate("uploaded_by", "username email photo city state")
      .populate("builder")
      .sort(sortOption)
      .skip(skip)
      .limit(perPage + 1), // Fetch one extra to determine hasMore
    Property.countDocuments(filter),
    getListingSettings(),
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
