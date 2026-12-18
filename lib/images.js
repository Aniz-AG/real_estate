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
