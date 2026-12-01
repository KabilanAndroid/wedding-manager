const { DIETARY_TYPES, STATUSES, modelAddFood, modelGetFoods } = require('../models/Food');
// renamed so it doesn't clash with the uploadImage *middleware*
const { uploadImage: uploadToCloudinary, deleteImage } = require('../../config/cloudinary');

// POST /api/admin/foods  (multipart form: name, price, dietary_type, description?, category_id?, status?, image?)
const addFood = async (req, res) => {
    // form-data fields always arrive as strings, so convert numbers ourselves
    const { name, description, dietary_type, status } = req.body;
    const price = Number(req.body.price);
    const categoryId = req.body.category_id ? Number(req.body.category_id) : null;

    if (typeof name !== 'string' || name.trim().length === 0) {
        return res.status(400).json({ message: 'please enter valid name' });
    }
    if (!Number.isFinite(price) || price < 0) {
        return res.status(400).json({ message: 'Price must be a number of 0 or more' });
    }
    if (!DIETARY_TYPES.includes(dietary_type)) {
        return res.status(400).json({ message: 'dietary_type must be Vegetarian or Non-Vegetarian' });
    }
    if (categoryId !== null && (!Number.isInteger(categoryId) || categoryId <= 0)) {
        return res.status(400).json({ message: 'Invalid category id' });
    }
    if (status && !STATUSES.includes(status)) {
        return res.status(400).json({ message: 'Status must be active or inactive' });
    }

    let uploaded = null;
    try {
        // req.file is set by the uploadImage middleware when an image was sent
        if (req.file) {
            uploaded = await uploadToCloudinary(req.file.buffer, 'wedding/foods');
        }
        const id = await modelAddFood({
            categoryId,
            name,
            description,
            price,
            dietaryType: dietary_type,
            imageUrl: uploaded?.secure_url,
            imagePublicId: uploaded?.public_id,
            status,
        });
        return res.status(201).json({ message: 'Food item added successfully', id, image: uploaded?.secure_url ?? null });
    }
    catch (error) {
        // the DB insert failed after the image went up -> remove the orphan image
        if (uploaded) {
            deleteImage(uploaded.public_id).catch((e) => console.error('cleanup deleteImage error:', e));
        }
        if (error.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({ message: 'That category does not exist' });
        }
        console.error('addFood error:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
}

// GET /api/admin/foods?page=1&limit=10
const getFoods = async (req, res) => {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);
    const offset = (page - 1) * limit;
    try {
        const { rows, total } = await modelGetFoods({ limit, offset });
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
}

module.exports = { addFood, getFoods };
