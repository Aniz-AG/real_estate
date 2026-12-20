// Server-only: the home page hero for a country, and the checks for saving one.
//
// A country's own hero wins; else the site-wide one (SiteSettings.hero); else
// null, meaning the newest listing's photo (as before Phase 5). Admin media
// lives on Cloudinary under the "hero/" folder.
import { connectDB } from "@/lib/db";
import { cached, cacheDelete } from "@/lib/cache";
import { getActiveCountries } from "@/lib/activeCountries";
import { SiteSettings } from "@/models/siteSettingsModel";

const TTL_MS = 5 * 60 * 1000;
const GLOBAL_KEY = "hero:global";
export const HERO_FOLDER = "hero";
export const HERO_MODES = ["property_photo", "video", "image"];

// A hero the page can show: a video with its poster, or an image.
export function isCompleteHero(hero) {
  if (!hero) return false;
  if (hero.mode === "video") return Boolean(hero.video?.url && hero.poster?.url);
  if (hero.mode === "image") return Boolean(hero.image?.url);
  return false;
}

// Only what the page needs, as plain JSON.
function publicHero(hero) {
  const overlay = Number(hero.overlay_opacity);
  const out = { mode: hero.mode, overlay_opacity: Number.isFinite(overlay) ? overlay : 0.35 };
  if (hero.mode === "video") {
    out.video = { url: hero.video.url };
    out.poster = { url: hero.poster.url };
  } else {
    out.image = { url: hero.image.url };
  }
  return out;
}

async function loadGlobalHero() {
  try {
    await connectDB();
    const s = await SiteSettings.findOne().select("hero").lean();
    return isCompleteHero(s?.hero) ? publicHero(s.hero) : null;
  } catch (error) {
    console.error("Hero: database unavailable:", error.message);
    return null;
  }
}

export async function getHomeHero(countryCode) {
  const countries = await getActiveCountries();
  const own = countries.find((c) => c.code === countryCode)?.hero;
  if (isCompleteHero(own)) return publicHero(own);
  return cached(GLOBAL_KEY, TTL_MS, loadGlobalHero);
}

export function invalidateHeroCaches() {
  cacheDelete(GLOBAL_KEY);
  cacheDelete("countries:active");
}

// ---------------------------------------------------------------------------
// Saving (admin): checks a hero sent by the browser. Media must be on this
// site's Cloudinary account; uploaded files are in the hero/ folder, and a
// poster may also be a frame Cloudinary derives from the video (no file of
// its own). Throws a message fit to show the admin.

const text = (v) => (typeof v === "string" ? v.trim() : "");

function media(input, label, { video = false } = {}) {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const url = text(input?.url);
  const public_id = text(input?.public_id);
  if (!url) return null;
  if (!cloud || !url.startsWith(`https://res.cloudinary.com/${cloud}/`)) {
    throw new Error(`The ${label} must be uploaded here (Cloudinary).`);
  }
  if (public_id && !public_id.startsWith(`${HERO_FOLDER}/`)) throw new Error(`The ${label} is not a hero upload.`);
  const out = { url, public_id };
  if (video) {
    const d = Number(input?.duration);
    if (Number.isFinite(d) && d >= 0) out.duration = d;
  }
  return out;
}

export function parseHero(input) {
  if (!input || typeof input !== "object") throw new Error("The hero could not be read.");
  const mode = HERO_MODES.includes(input.mode) ? input.mode : null;
  if (!mode) throw new Error("Choose what the hero shows.");
  const overlay = Number(input.overlay_opacity);
  if (!Number.isFinite(overlay) || overlay < 0 || overlay > 0.9) throw new Error("Darkening must be between 0 and 90%.");

  const hero = {
    mode,
    overlay_opacity: Math.round(overlay * 100) / 100,
    video: media(input.video, "video", { video: true }) || {},
    image: media(input.image, "image") || {},
    poster: media(input.poster, "poster") || {},
  };
  if (mode === "video" && (!hero.video.url || !hero.poster.url)) {
    throw new Error("A hero video needs both the video and a poster image.");
  }
  if (mode === "image" && !hero.image.url) throw new Error("Upload the hero image.");
  return hero;
}

// Uploaded files the old hero had and the new one doesn't, to delete.
export function replacedUploads(oldHero, newHero) {
  const ids = (h) => ({
    video: [h?.video?.public_id].filter(Boolean),
    image: [h?.image?.public_id, h?.poster?.public_id].filter(Boolean),
  });
  const before = ids(oldHero);
  const after = ids(newHero);
  const keep = new Set([...after.video, ...after.image]);
  const mine = (id) => id.startsWith(`${HERO_FOLDER}/`) && !keep.has(id);
  return { video: before.video.filter(mine), image: before.image.filter(mine) };
}
