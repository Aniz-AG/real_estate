import { connectDB } from '@/lib/db';
import { Property } from '@/models/propertyModel';
import { User } from '@/models/userModel'; // Required for populate
import { Builder } from '@/models/builderModel'; // Required for populate
import { asyncHandler } from '@/lib/helpers';
import { sampleIsHidden, toPublicProperty } from '@/lib/publicProperty';
import { getListingSettings } from '@/lib/listingSettings';

export default async function handler(req, res) {
    await connectDB();

    if (req.method === 'GET') {
        return getProperty(req, res);
    }

    res.status(405).json({ success: false, message: 'Method not allowed' });
}

const getProperty = asyncHandler(async (req, res) => {
    const { id } = req.query;

    const property = await Property.findById(id)
        .populate('uploaded_by', 'username email photo city state phone')
        .populate('builder');

    // A hidden sample listing is, to the public, not there at all.
    const listingSettings = await getListingSettings();
    if (!property || sampleIsHidden(property, listingSettings)) {
        return res.status(404).json({
            success: false,
            message: 'Property not found',
        });
    }

    res.status(200).json({
        success: true,
        message: 'Property fetched successfully',
        property: toPublicProperty(property, listingSettings),
    });
});
