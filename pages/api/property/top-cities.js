import { connectDB } from '@/lib/db';
import { Property } from '@/models/propertyModel';
import { asyncHandler } from '@/lib/helpers';
import { getListingSettings } from '@/lib/listingSettings';
import { publicScope } from '@/lib/propertySearch';
import { countryFromRequest } from '@/lib/requestCountry';

export default async function handler(req, res) {
    await connectDB();

    if (req.method === 'GET') {
        return getTopCities(req, res);
    }

    res.status(405).json({ success: false, message: 'Method not allowed' });
}

const getTopCities = asyncHandler(async (req, res) => {
    const listingSettings = await getListingSettings();
    const cities = await Property.aggregate([
        // This country's listings only, no hidden samples.
        { $match: publicScope(countryFromRequest(req), listingSettings) },
        {
            $group: {
                _id: '$address.city',
                count: { $sum: 1 },
                state: { $first: '$address.state' },
            },
        },
        {
            // Ties by name, so cities with equal counts keep a stable order.
            $sort: { count: -1, _id: 1 },
        },
        {
            $limit: 5,
        },
        {
            $project: {
                _id: 0,
                city: '$_id',
                state: 1,
                count: 1,
            },
        },
    ]);

    res.status(200).json({
        success: true,
        message: 'Top cities fetched successfully',
        cities,
    });
});
