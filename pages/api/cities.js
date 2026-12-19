import { citiesFor } from '@/lib/countryCities';
import { countryFromRequest } from '@/lib/requestCountry';

export default function handler(req, res) {
    if (req.method !== 'GET') {
        return res.status(405).json({ success: false, message: 'Method not allowed' });
    }

    const query = (req.query?.query || '').toString().trim().toLowerCase();
    const limit = Math.min(parseInt(req.query?.limit || '50', 10), 100);
    const cities = citiesFor(countryFromRequest(req));

    if (!query) {
        return res.status(200).json({
            success: true,
            cities: cities.slice(0, limit),
        });
    }

    const results = cities.filter((city) =>
        `${city.name} ${city.state}`.toLowerCase().includes(query)
    ).slice(0, limit);

    return res.status(200).json({
        success: true,
        cities: results,
    });
}
