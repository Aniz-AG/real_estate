import mongoose from "mongoose";

// One document per country the site serves. Adding a country means adding a
// document, not code. lib/countries.js holds the defaults these are seeded
// from (scripts/migrations/2026-12-country-backfill.mjs).

const { Schema } = mongoose;

const mediaSchema = new Schema(
  {
    public_id: { type: String, trim: true, default: "" },
    url: { type: String, trim: true, default: "" },
  },
  { _id: false },
);

// Home hero background. Used per country here and as the site-wide fallback
// in SiteSettings.hero.
export const heroSchema = new Schema(
  {
    mode: {
      type: String,
      enum: ["property_photo", "video", "image"],
      default: "property_photo",
    },
    video: {
      type: new Schema(
        {
          public_id: { type: String, trim: true, default: "" },
          url: { type: String, trim: true, default: "" },
          duration: { type: Number, min: 0 },
        },
        { _id: false },
      ),
      default: () => ({}),
    },
    image: { type: mediaSchema, default: () => ({}) },
    // Shown while the video loads, and instead of it when motion is reduced.
    poster: { type: mediaSchema, default: () => ({}) },
    overlay_opacity: { type: Number, min: 0, max: 0.9, default: 0.35 },
  },
  { _id: false },
);

heroSchema.pre("validate", function () {
  if (this.mode === "video" && (!this.video?.url || !this.poster?.url)) {
    this.invalidate("video", "A hero video needs both the video and a poster image.");
  }
  if (this.mode === "image" && !this.image?.url) {
    this.invalidate("image", "Choose a hero image.");
  }
});

const citySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    region: { type: String, trim: true, default: "" },
    slug: { type: String, trim: true, lowercase: true },
  },
  { _id: false },
);

const whyCardSchema = new Schema(
  {
    icon: { type: String, trim: true },
    title: { type: String, trim: true, required: true },
    body: { type: String, trim: true, default: "" },
    href: { type: String, trim: true },
    cta: { type: String, trim: true },
  },
  { _id: false },
);

// The country's section on the "Explore International" page, edited on
// /admin/countries. Empty fields fall back to the drafts in
// lib/countryContent.js; no banner falls back to a listing photo.
export const CONTENT_LIMITS = { tagline: 160, intro: 600, cta: 40, facts: 6, fact_label: 40, fact_value: 240 };

const contentSchema = new Schema(
  {
    tagline: { type: String, trim: true, maxlength: CONTENT_LIMITS.tagline, default: "" },
    intro: { type: String, trim: true, maxlength: CONTENT_LIMITS.intro, default: "" },
    cta: { type: String, trim: true, maxlength: CONTENT_LIMITS.cta, default: "" },
    facts: {
      type: [
        new Schema(
          {
            label: { type: String, trim: true, required: true, maxlength: CONTENT_LIMITS.fact_label },
            value: { type: String, trim: true, required: true, maxlength: CONTENT_LIMITS.fact_value },
          },
          { _id: false },
        ),
      ],
      default: undefined,
      validate: [(v) => !v || v.length <= CONTENT_LIMITS.facts, `At most ${CONTENT_LIMITS.facts} facts.`],
    },
    banner: { type: mediaSchema, default: () => ({}) },
  },
  { _id: false },
);

const countrySchema = new Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      match: [/^[A-Z]{2}$/, "Use the two-letter ISO country code."],
    },
    name: { type: String, required: true, trim: true },
    short_name: { type: String, trim: true },
    is_active: { type: Boolean, default: true },
    is_default: { type: Boolean, default: false },
    sort_order: { type: Number, default: 0 },

    currency: {
      type: new Schema(
        {
          code: { type: String, required: true, uppercase: true, trim: true, match: /^[A-Z]{3}$/ },
          symbol: { type: String, trim: true, default: "" },
          locale: { type: String, trim: true, default: "en" },
          // "indian" → Lac / Cr; "compact" → 1.85M
          style: { type: String, enum: ["indian", "compact"], default: "compact" },
        },
        { _id: false },
      ),
      required: true,
    },
    budget_steps: {
      min: { type: [Number], default: [] },
      max: { type: [Number], default: [] },
    },

    area_units: { type: [String], default: ["sqft"] },
    default_area_unit: { type: String, default: "sqft" },

    region_label: { type: String, trim: true, default: "State" },
    postal_code: {
      type: new Schema(
        {
          label: { type: String, trim: true, default: "Postal code" },
          pattern: { type: String, default: "" },
          required: { type: Boolean, default: false },
        },
        { _id: false },
      ),
      default: () => ({}),
    },
    phone: {
      type: new Schema(
        {
          dial_code: { type: String, trim: true, match: /^\+\d{1,4}$/ },
          national_length: { type: [Number], default: [] },
        },
        { _id: false },
      ),
      default: () => ({}),
    },
    timezones: { type: [String], default: [] },

    regulatory: {
      label: { type: String, trim: true, default: "" },
      number_label: { type: String, trim: true, default: "" },
    },

    cities: { type: [citySchema], default: [] },

    hero: { type: heroSchema, default: () => ({}) },

    content: { type: contentSchema, default: undefined },

    // Optional per-country text for the four "why" cards (Phase 3/4).
    copy: {
      why_cards: { type: [whyCardSchema], default: undefined },
    },
  },
  { timestamps: true },
);

export const Country =
  mongoose.models.Country || mongoose.model("Country", countrySchema);
