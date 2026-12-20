import { connectDB } from '@/lib/db';
import { Contact } from '@/models/ContactModel';
import { withAuth } from '@/lib/middleware';
import { asString, literalRegExp } from '@/lib/sanitize';

async function handler(req, res) {
    await connectDB();

    if (req.method === 'GET') {
        try {
            const pageNum = Math.max(1, parseInt(asString(req.query.page), 10) || 1);
            const limitNum = Math.min(50, Math.max(1, parseInt(asString(req.query.limit), 10) || 12));
            const skip = (pageNum - 1) * limitNum;
            const search = asString(req.query.search).trim();
            const filter = asString(req.query.filter) || 'all';

            // Build query
            let query = {};

            // Search filter: the text is matched literally, never as a pattern.
            if (search) {
                const pattern = literalRegExp(search);
                query.$or = [{ name: pattern }, { email: pattern }, { subject: pattern }, { message: pattern }];
            }

            // Read/unread filter
            if (filter === 'read') {
                query.isRead = true;
            } else if (filter === 'unread') {
                query.isRead = false;
            }

            const [contacts, total, unreadCount] = await Promise.all([
                Contact.find(query)
                    .sort({ createdAt: -1 })
                    .skip(skip)
                    .limit(limitNum),
                Contact.countDocuments(query),
                Contact.countDocuments({ isRead: false }),
            ]);

            res.status(200).json({
                success: true,
                contacts,
                total,
                unreadCount,
                totalPages: Math.ceil(total / limitNum),
                currentPage: pageNum,
            });
        } catch (error) {
            console.error('Error fetching contacts:', error);
            res.status(500).json({ success: false, message: 'Failed to fetch contacts' });
        }
    } else if (req.method === 'PUT') {
        try {
            const { contactId, isRead } = req.body;

            if (!contactId || isRead === undefined) {
                return res.status(400).json({ success: false, message: 'Contact ID and isRead status are required' });
            }

            const contact = await Contact.findByIdAndUpdate(
                contactId,
                { isRead },
                { returnDocument: 'after' }
            );

            if (!contact) {
                return res.status(404).json({ success: false, message: 'Contact not found' });
            }

            res.status(200).json({ success: true, contact });
        } catch (error) {
            console.error('Error updating contact:', error);
            res.status(500).json({ success: false, message: 'Failed to update contact' });
        }
    } else if (req.method === 'DELETE') {
        try {
            const { id } = req.query;

            if (!id) {
                return res.status(400).json({ success: false, message: 'Contact ID is required' });
            }

            const contact = await Contact.findByIdAndDelete(id);

            if (!contact) {
                return res.status(404).json({ success: false, message: 'Contact not found' });
            }

            res.status(200).json({ success: true, message: 'Contact deleted successfully' });
        } catch (error) {
            console.error('Error deleting contact:', error);
            res.status(500).json({ success: false, message: 'Failed to delete contact' });
        }
    } else {
        res.status(405).json({ success: false, message: 'Method not allowed' });
    }
}

export default withAuth(handler, true); // true = admin only
