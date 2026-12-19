import { connectDB } from '@/lib/db';
import { User } from '@/models/userModel';
import { rateLimit, getClientIp, tooMany } from '@/lib/rateLimit';
import { isPhone } from '@/lib/sanitize';
import { DEFAULT_COUNTRY, normalizeCountryCode } from '@/lib/countries';

const handler = async (req, res) => {
    await connectDB();

    if (req.method === 'POST') {
        return handleRegister(req, res);
    }

    res.status(405).json({ success: false, message: 'Method not allowed' });
};

const handleRegister = async (req, res) => {
    try {
        const { username, phone, city, state } = req.body || {};
        // The market the account is for (the country being browsed when it
        // signed up). Unknown or missing codes fall back to India.
        const country = normalizeCountryCode(req.body?.country) || DEFAULT_COUNTRY;

        // Validation
        if (!username || !phone || !city || !state) {
            return res.status(400).json({
                success: false,
                message: 'All fields are required'
            });
        }

        // Plain strings only (no Mongo operator objects), within sane lengths.
        const fields = [username, city, state];
        if (
            !isPhone(phone) ||
            fields.some((v) => typeof v !== 'string' || v.trim().length < 2 || v.length > 50)
        ) {
            return res.status(400).json({
                success: false,
                message: 'Enter a valid name, 10-digit phone number, city and state',
            });
        }

        if (!rateLimit(`register:ip:${getClientIp(req)}`, { limit: 10, windowMs: 60 * 60 * 1000 })) {
            return tooMany(res, 'Too many sign-ups from this network. Please try again later.');
        }

        // Check if user already exists
        const existingUser = await User.findOne({ phone });

        if (existingUser) {
            return res.status(400).json({
                success: false,
                message: 'User with this phone number already exists',
            });
        }

        // Create user
        const user = await User.create({
            username,
            phone,
            city,
            state,
            country,
        });

        // No session here: registration doesn't prove the caller owns the
        // phone number, so a token is only issued after OTP verification.
        res.status(201).json({
            success: true,
            message: 'User registered successfully',
            user: {
                _id: user._id,
                username: user.username,
                phone: user.phone,
                photo: user.photo,
                city: user.city,
                state: user.state,
                country: user.country,
                role: user.role,
            },
        });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Registration failed',
        });
    }
};

export default handler;
