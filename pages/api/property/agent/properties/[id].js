import { connectDB } from '@/lib/db';
import { Property } from '@/models/propertyModel';
import { User } from '@/models/userModel'; // Required for populate
import { asString } from '@/lib/sanitize';
import { toPublicProperties } from '@/lib/publicProperty';
import { getListingSettings } from '@/lib/listingSettings';

export default async function handler(req, res) {
    await connectDB();

    if (req.method !== 'GET') {
        return res.status(405).json({ success: false, message: 'Method not allowed' });
    }

    try {
        const { id } = req.query;

        const properties = await Property.find({ uploaded_by: asString(id) })
            .sort({ createdAt: -1 })
            .populate('uploaded_by', 'username email photo city state');

        res.status(200).json({
            success: true,
            properties: toPublicProperties(properties, await getListingSettings()),
            count: properties.length,
        });
    } catch (error) {
        console.error('Get agent properties error:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to fetch agent properties',
        });
    }
}
