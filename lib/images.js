export const PLACEHOLDER_IMAGE = "/placeholder.svg";

// Cloudinary delivery optimisation: auto format (webp/avif), auto quality and a
// width cap so cards don't download multi-megabyte originals. Non-Cloudinary
// URLs (placeholders, external) are returned untouched.
export function optimizeImage(url, width = 800) {
  if (!url || typeof url !== "string") return url;
  if (!url.includes("res.cloudinary.com") || !url.includes("/upload/")) return url;
  if (/\/upload\/[^/]*(f_auto|q_auto)/.test(url)) return url;
  return url.replace("/upload/", `/upload/f_auto,q_auto,c_limit,w_${width}/`);
}

// Cloudinary video at a capped width, auto quality and codec, as MP4 (plays
// everywhere). Used for the home hero (720 px on phones, 1280 px otherwise).
export function optimizeVideo(url, width = 1280) {
  if (!url || typeof url !== "string") return url;
  if (!url.includes("res.cloudinary.com") || !url.includes("/video/upload/")) return url;
  const sized = /\/video\/upload\/[^/]*(q_auto|w_\d)/.test(url)
    ? url
    : url.replace("/video/upload/", `/video/upload/q_auto,vc_auto,c_limit,w_${width}/`);
  return sized.replace(/\.(mov|webm|mkv|avi|m4v)(\?.*)?$/i, ".mp4$2");
}
