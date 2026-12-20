import { connectDB } from "@/lib/db";
import { Property } from "@/models/propertyModel";
import { Builder } from "@/models/builderModel";
import { withAuth } from "@/lib/middleware";
import { uploadToCloudinary } from "@/lib/helpers";
import { cacheDeleteByPrefix } from "@/lib/cache";
import { invalidateListingSettings } from "@/lib/listingSettings";
import { DEFAULT_COUNTRY, normalizeCountryCode, postalCodeRules } from "@/lib/countries";
import formidable from "formidable";
import fs from "fs";

export const config = {
  api: {
    bodyParser: false,
  },
};

async function handler(req, res) {
  if (req.method !== "POST") {
    return res
      .status(405)
      .json({ success: false, message: "Method not allowed" });
  }

  await connectDB();

  try {
    // Parse form data
    const form = formidable({
      multiples: true,
      maxFileSize: 10 * 1024 * 1024, // 10MB
    });

    const [fields, files] = await new Promise((resolve, reject) => {
      form.parse(req, (err, fields, files) => {
        if (err) reject(err);
        resolve([fields, files]);
      });
    });

    // Helper to get field value
    const getField = (name) => {
      const value = fields[name];
      return Array.isArray(value) ? value[0] : value;
    };

    // The admin picks the country before the form opens. Unknown or missing
    // means India, as it did before listings had a country.
    const country = normalizeCountryCode(getField("country")) || DEFAULT_COUNTRY;
    // India's 6-digit pincode is required, and older forms filled in "000000"
    // when it was left blank. The UAE has no postal codes, so store none.
    const pincodeRequired = postalCodeRules(country).required;
    const pincode = getField("pincode") || (pincodeRequired ? "000000" : "");

    // Upload images to Cloudinary
    const imageFiles = files.images;
    const photos = [];

    if (imageFiles) {
      const fileArray = Array.isArray(imageFiles) ? imageFiles : [imageFiles];

      for (const file of fileArray) {
        if (file && file.filepath) {
          try {
            const result = await uploadToCloudinary(
              file.filepath,
              "properties",
            );
            photos.push({
              public_id: result.public_id,
              url: result.url,
            });
            // Clean up temp file
            fs.unlink(file.filepath, (err) => {
              if (err) console.error("Error deleting temp file:", err);
            });
          } catch (uploadError) {
            console.error("Error uploading image:", uploadError);
          }
        }
      }
    }

    if (photos.length === 0) {
      return res
        .status(400)
        .json({ success: false, message: "At least one image is required" });
    }

    // Resolve builder reference (if provided) and upload brochure (if provided)
    const builderId = getField("builderId");
    let builderName = "";
    if (builderId) {
      const builder = await Builder.findById(builderId);
      if (builder) builderName = builder.name;
    }

    let brochure;
    const brochureFile = Array.isArray(files.brochure)
      ? files.brochure[0]
      : files.brochure;
    if (brochureFile && brochureFile.filepath) {
      try {
        const result = await uploadToCloudinary(
          brochureFile.filepath,
          "brochures",
          "raw",
        );
        brochure = { public_id: result.public_id, url: result.url };
        fs.unlink(brochureFile.filepath, (err) => {
          if (err) console.error("Error deleting temp file:", err);
        });
      } catch (uploadError) {
        console.error("Error uploading brochure:", uploadError);
      }
    }

    // Parse amenities from form data
    const amenities = {};
    const amenityFields = [
      "reserved_parking",
      "visitor_parking",
      "lift",
      "power_backup",
      "gas_pipeline",
      "park",
      "kids_play_area",
      "gymnasium",
      "swimming_pool",
      "club_house",
      "security",
      "cctv",
      "fire_safety",
      "water_storage",
      "rain_water_harvesting",
      "sewage_treatment",
      "intercom",
      "maintenance_staff",
    ];
    amenityFields.forEach((amenity) => {
      const value = getField(amenity);
      if (value === "true" || value === true) {
        amenities[amenity] = true;
      }
    });

    // Create property with the expanded schema structure
    const property = await Property.create({
      country,
      title: getField("title") || "",
      address: {
        property_address: getField("address"),
        locality: getField("locality") || "",
        city: getField("city"),
        state: getField("state"),
        pincode,
      },
      property_category: getField("propertyCategory") || "residential",
      property_type: getField("propertyType") || "apartment",
      bhk_type: getField("bhkType") || "",
      price: Number(getField("price")),
      price_max: getField("priceMax") ? Number(getField("priceMax")) : undefined,
      price_per_sqft: getField("pricePerSqft")
        ? Number(getField("pricePerSqft"))
        : undefined,
      price_unit: getField("priceUnit") || "sqft",
      is_negotiable: getField("isNegotiable") === "true",
      maintenance_charges: getField("maintenanceCharges")
        ? Number(getField("maintenanceCharges"))
        : 0,
      photos,
      video_url: getField("videoUrl") || "",
      has_photos: photos.length > 0,
      has_videos: !!getField("videoUrl"),
      nums_bedrooms: Number(getField("bedrooms")) || 1,
      nums_bathrooms: Number(getField("bathrooms")) || 1,
      nums_balconies: Number(getField("balconies")) || 0,
      covered_area: getField("coveredArea")
        ? Number(getField("coveredArea"))
        : undefined,
      carpet_area: getField("carpetArea")
        ? Number(getField("carpetArea"))
        : undefined,
      plot_area: getField("plotArea")
        ? Number(getField("plotArea"))
        : undefined,
      square_feet: Number(getField("area")) || 1,
      floor_number: getField("floorNumber") || "",
      total_floors: Number(getField("totalFloors")) || 1,
      possession_status: getField("possessionStatus") || "",
      possession_date: getField("possessionDate")
        ? new Date(getField("possessionDate"))
        : undefined,
      status: "available",
      usage_type: getField("usageType") || "sale",
      sale_type: getField("saleType") || "",
      facing: getField("facing") || "",
      property_age: getField("propertyAge") || "",
      ownership: getField("ownership") || "",
      furnishing: getField("furnishing") || "",
      posted_by_type: getField("postedByType") || "owner",
      amenities,
      is_verified: false,
      is_featured: getField("isFeatured") === "true",
      is_project: getField("isProject") === "true",
      is_top_project: getField("isTopProject") === "true",
      is_premium: getField("isPremium") === "true",
      project_name: getField("projectName") || "",
      builder_name: builderName || getField("builderName") || "",
      builder: builderId || undefined,
      project_size: getField("projectSize") || "",
      total_units: getField("totalUnits") ? Number(getField("totalUnits")) : undefined,
      launch_date: getField("launchDate") || "",
      price_text: getField("priceText") || "",
      rera_number: getField("reraNumber") || "",
      show_rera: getField("showRera") === "true",
      google_maps_link: getField("googleMapsLink") || "",
      brochure,
      contact_person_name: getField("contactPersonName") || "",
      description: getField("description") || "No description provided.",
      contact_phone: getField("contactPhone") || "",
      contact_whatsapp: getField("contactWhatsapp") || "",
      contact_email: getField("contactEmail") || "",
      uploaded_by: req.user._id.toString(),
    });

    if (builderId) cacheDeleteByPrefix(`builder:${builderId}:`);
    invalidateListingSettings();

    res.status(201).json({
      success: true,
      message: "Property created successfully",
      property,
    });
  } catch (error) {
    console.error("Error creating property:", error);
    res
      .status(500)
      .json({
        success: false,
        message: error.message || "Failed to create property",
      });
  }
}

export default withAuth(handler, true); // Admin only
