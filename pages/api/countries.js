import { getActiveCountries } from "@/lib/activeCountries";

// Public list of the countries the site serves: what the country-aware pages
// need. See lib/activeCountries.js for where the list comes from.
export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ success: false, message: "Method not allowed" });
  }
  try {
    const countries = await getActiveCountries();
    res.status(200).json({ success: true, countries });
  } catch (error) {
    console.error("Fetch countries error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch countries" });
  }
}
