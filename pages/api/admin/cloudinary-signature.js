// Admin: a signature for uploading one file straight from the browser to
// Cloudinary (the home hero's video, image and poster), so large videos never
// pass through this server. Signed params: folder and timestamp; Cloudinary
// rejects a signature older than an hour.
import { v2 as cloudinary } from "cloudinary";
import { withAuth } from "@/lib/middleware";
import { HERO_FOLDER } from "@/lib/heroMedia";

async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ success: false, message: "Method not allowed" });
  }
  const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: secret } = process.env;
  if (!cloud || !apiKey || !secret) {
    return res.status(503).json({ success: false, message: "Uploads are not set up on this server." });
  }
  const timestamp = Math.round(Date.now() / 1000);
  const params = { folder: HERO_FOLDER, timestamp };
  const signature = cloudinary.utils.api_sign_request(params, secret);
  return res.status(200).json({ success: true, cloud_name: cloud, api_key: apiKey, signature, ...params });
}

export default withAuth(handler, true); // Admin only
