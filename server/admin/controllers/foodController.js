// server/admin/controllers/foodController.js
const { DIETARY_TYPES, STATUSES, ITEM_TYPES, modelAddFood, modelGetFoods } = require('../models/Food');
const { uploadImage, deleteImage } = require('../../config/cloudinary');

// POST /api/admin/foods  (multipart form: name, price, dietaryType, itemType?, description?, categoryId?, status?, image?)
// The form arrives as text, so numbers have to be converted here.
const addFood = async (req, res) => {
    const { name, description, dietaryType, status } = req.body;
    const itemType = req.body.itemType || 'single';
    const price = Number(req.body.price);
    const categoryId = req.body.categoryId ? Number(req.body.categoryId) : null;

    // 1. check the input before doing any work
    if (typeof name !== 'string' || name.trim().length === 0) {
        return res.status(400).json({ message: 'please enter valid name' });
    }
    if (!Number.isFinite(price) || price < 0) {
        return res.status(400).json({ message: 'Price must be a number of 0 or more' });
    }
    if (!DIETARY_TYPES.includes(dietaryType)) {
        return res.status(400).json({ message: `dietaryType must be one of: ${DIETARY_TYPES.join(', ')}` });
    }
    if (!ITEM_TYPES.includes(itemType)) {
        return res.status(400).json({ message: `itemType must be one of: ${ITEM_TYPES.join(', ')}` });
    }
    if (status && !STATUSES.includes(status)) {
        return res.status(400).json({ message: 'Status must be active or inactive' });
    }
    if (categoryId !== null && (!Number.isInteger(categoryId) || categoryId <= 0)) {
        return res.status(400).json({ message: 'Invalid category id' });
    }

    let uploaded = null;
    try {
        // 2. send the image (if any) to Cloudinary. uploadImage middleware put it in req.file.buffer
        if (req.file) {
            uploaded = await uploadImage(req.file.buffer, 'foods');
        }

        // 3. save the row
        const id = await modelAddFood({
            categoryId,
            name,
            itemType,
            description,
            price,
            dietaryType,
            imageUrl: uploaded?.secure_url,
            imagePublicId: uploaded?.public_id,
            status,
        });

        return res.status(201).json({
            message: 'Food item added successfully',
            id,
            image: uploaded?.secure_url ?? null,
        });
    }
    catch (error) {
        // the image went up but the row didn't save, so remove the orphan image
        if (uploaded) {
            deleteImage(uploaded.public_id).catch(() => {});
        }
        if (error.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({ message: 'That category does not exist' });
        }
        console.error('addFood error:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

// GET /api/admin/foods?page=1&limit=10&categoryId=3
const getFoods = async (req, res) => {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);
    const offset = (page - 1) * limit;
    const categoryId = parseInt(req.query.categoryId, 10) || undefined;

    try {
        const { rows, total } = await modelGetFoods({ limit, offset, categoryId });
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
        console.error('getFoods error:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

module.exports = { addFood, getFoods };
