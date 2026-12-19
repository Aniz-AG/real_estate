import { connectDB } from '@/lib/db';
import { Property } from '@/models/propertyModel';
import { User } from '@/models/userModel'; // Required for populate to work
import { Builder } from '@/models/builderModel'; // Required for populate to work
import { literalRegExp } from '@/lib/sanitize';
import { toPublicProperties } from '@/lib/publicProperty';
import { getListingSettings } from '@/lib/listingSettings';
import { publicScope } from '@/lib/propertySearch';
import { countryFromRequest } from '@/lib/requestCountry';

export default async function handler(req, res) {
    await connectDB();

    if (req.method === 'GET') {
        try {
            const { city, limit = 12 } = req.query;

            // This country's listings only, no hidden samples.
            const listingSettings = await getListingSettings();
            const filter = publicScope(countryFromRequest(req), listingSettings);
            if (city) {
                // Case-insensitive city search
                filter['address.city'] = { $regex: literalRegExp(city, { exact: true }) };
            }

            // Capped: an unbounded ?limit= would dump the whole collection.
            const parsedLimit = Math.min(Math.max(parseInt(limit) || 12, 1), 50);

            const properties = await Property.find(filter)
                .sort({ createdAt: -1 })
                .limit(parsedLimit)
                .populate('uploaded_by', 'username email photo city state')
                .populate('builder');

            return res.status(200).json({
                success: true,
                message: 'Latest properties fetched successfully',
                properties: toPublicProperties(properties, listingSettings),
                city: city || 'all',
            });
        } catch (error) {
            console.error('Error fetching latest properties:', error);
            return res.status(500).json({ success: false, message: error.message });
        }
    }

    res.status(405).json({ success: false, message: 'Method not allowed' });
}
