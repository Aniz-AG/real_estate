import { connectDB } from '@/lib/db';
import { User } from '@/models/userModel';
import { asString } from '@/lib/sanitize';

const AGENT_PUBLIC_FIELDS = 'username email phone photo city state';

export default async function handler(req, res) {
    await connectDB();

    if (req.method !== 'GET') {
        return res.status(405).json({ success: false, message: 'Method not allowed' });
    }

    try {
        const { id } = req.query;

        // Public endpoint: only agents (admins), and only their public profile.
        // Never a regular user's record, search history or activity.
        const agent = await User.findOne({ _id: asString(id), role: 'admin' }).select(AGENT_PUBLIC_FIELDS);

        if (!agent) {
            return res.status(404).json({
                success: false,
                message: 'Agent not found',
            });
        }

        res.status(200).json({
            success: true,
            agent,
        });
    } catch (error) {
        console.error('Get agent error:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to fetch agent',
        });
    }
}
