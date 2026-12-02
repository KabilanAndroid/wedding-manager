// server/controllers/servicesController.js
// Public (no login) data for the customer website's service pages.
const { modelGetFoods } = require('../admin/models/Food');

// GET /api/services/food?page=1&limit=20
// Same rows as the admin list, but only items whose status is 'active'.
const getPublicFoods = async (req, res) => {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);
    const offset = (page - 1) * limit;

    try {
        const { rows, total } = await modelGetFoods({ limit, offset, status: 'active' });
        return res.status(200).json({
            message: 'Food items',
            foods: rows,
            page,
            limit,
            total,
            hasMore: offset + rows.length < total,
        });
    }
    catch (error) {
        console.error('getPublicFoods error:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

module.exports = { getPublicFoods };
