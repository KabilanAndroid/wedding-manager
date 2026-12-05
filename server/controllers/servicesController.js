// server/controllers/servicesController.js
// Public (no login) data for the customer website's service pages.
const { modelGetFoods } = require('../admin/models/Food');
const {
    modelGetPublicCategories,
    modelFindCategoryBySlug,
    modelGetPublicSubCategories,
} = require('../models/Services');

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

// GET /api/services/categories
// Active categories for the header nav / menu: { id, name, slug, description, image, count }
const getPublicCategories = async (req, res) => {
    try {
        const categories = await modelGetPublicCategories();
        return res.status(200).json({ message: 'Categories', categories });
    } catch (error) {
        console.error('getPublicCategories error:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

// GET /api/services/categories/:slug/subcategories?sort=priceLow&page=1&limit=50
// One category + its active sub-categories. sort: priceLow (default) | priceHigh | newest
const getPublicSubCategories = async (req, res) => {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 50);
    const offset = (page - 1) * limit;
    try {
        const category = await modelFindCategoryBySlug(String(req.params.slug || '').toLowerCase());
        if (!category) return res.status(404).json({ message: 'Category not found' });

        const { rows, total } = await modelGetPublicSubCategories({
            categoryId: category.id,
            sort: req.query.sort,
            limit,
            offset,
        });
        return res.status(200).json({ message: 'Sub-categories', category, subCategories: rows, page, limit, total });
    } catch (error) {
        console.error('getPublicSubCategories error:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

module.exports = { getPublicFoods, getPublicCategories, getPublicSubCategories };
