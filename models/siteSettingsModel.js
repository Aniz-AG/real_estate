import mongoose from "mongoose";
import { heroSchema } from "./countryModel.js";

const siteSettingsSchema = new mongoose.Schema(
  {
    address_line: { type: String, trim: true, default: "" },
    city: { type: String, trim: true, default: "" },
    state: { type: String, trim: true, default: "" },
    pincode: { type: String, trim: true, default: "" },

    phone: { type: String, trim: true, default: "" },
    whatsapp: { type: String, trim: true, default: "" },
    email: { type: String, trim: true, default: "" },
    support_email: { type: String, trim: true, default: "" },
    office_hours: { type: String, trim: true, default: "" },

    social: {
      facebook: { type: String, trim: true, default: "" },
      twitter: { type: String, trim: true, default: "" },
      instagram: { type: String, trim: true, default: "" },
      linkedin: { type: String, trim: true, default: "" },
      youtube: { type: String, trim: true, default: "" },
    },

    show_top_cities: { type: Boolean, default: true },

    // RERA numbers: "per_property" follows each listing's show_rera;
    // "hidden" removes them everywhere (Phase 2).
    rera_mode: {
      type: String,
      enum: ["per_property", "hidden"],
      default: "per_property",
    },

    // Seeded UAE demo listings (is_sample) stay off the public site unless
    // this is on; admins always see them.
    show_sample_listings: { type: Boolean, default: false },

    // Site-wide home hero; a country's own hero overrides it (Phase 5).
    hero: { type: heroSchema, default: () => ({}) },
  },
  {
    timestamps: true,
  },
);

export const SiteSettings =
  mongoose.models.SiteSettings ||
  mongoose.model("SiteSettings", siteSettingsSchema);
