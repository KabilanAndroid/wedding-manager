const { modelNameValidation } = require('../models/Categories');
const { deleteImageByUrl } = require('../../config/cloudinary');
const {
    modelGetSubCategoryImage,
    modelAddSubCategories,
    modelGetSubCategories,
    modelUpdateSubCategory,
    modelDeleteSubCategory,
} = require('../models/subCategories');

// Checks the form body; returns an error message, or null when it is fine
function validateBody({ name, categoryId, price, status }) {
    if (!modelNameValidation(name)) return 'please enter valid name';
    if (!Number.isInteger(Number(categoryId)) || Number(categoryId) <= 0) return 'please choose a category';
    if (price !== undefined && (isNaN(Number(price)) || Number(price) < 0)) return 'please enter a valid price';
    if (status && !['active', 'inactive'].includes(status)) return 'Status must be active or inactive';
    return null;
}

// Body → values for the model
const toFields = ({ name, categoryId, description, price, image, status }) => ({
    name,
    categoryId: Number(categoryId),
    description,
    price: Number(price) || 0,
    image,
    status,
});

// Shared error answers for add / update
function sendSaveError(res, error, where) {
    if (error.message === 'Sub-category already exists') {
        return res.status(409).json({ message: 'Sub-category already exists in this category' });
    }
    if (error.code === 'ER_NO_REFERENCED_ROW_2') {
        return res.status(400).json({ message: 'Selected category does not exist' });
    }
    console.error(`${where} error:`, error);
    return res.status(500).json({ message: 'Internal server error' });
}

const validId = (raw) => {
    const id = Number(raw);
    return Number.isInteger(id) && id > 0 ? id : null;
};

// POST /api/admin/addsubcategory  { name, categoryId, description, price, image, status }
const addSubcategory = async (req, res) => {
    const invalid = validateBody(req.body);
    if (invalid) return res.status(400).json({ message: invalid });
    try {
        const addSubcategory = await modelAddSubCategories(toFields(req.body));
        return res.status(201).json({ message: 'subcategory added successfully', addSubcategory });
    } catch (error) {
        return sendSaveError(res, error, 'addSubcategory');
    }
};

// GET /api/admin/getsubcategories?page=1&limit=5&categoryId=4   (categoryId optional → all)
const getSubcategories = async (req, res) => {
    // page starts at 1; limit is capped at 50
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 5, 1), 50);
    const offset = (page - 1) * limit;
    const categoryId = validId(req.query.categoryId); // null = every category
    try {
        const { rows, total } = await modelGetSubCategories({ limit, offset, categoryId });
        return res.status(200).json({
            message: 'Sub-categories',
            subCategories: rows,
            page,
            limit,
            total,
        });
    } catch (error) {
        console.error('getSubcategories error:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

// POST /api/admin/updatesubcategory/:id
const updateSubcategory = async (req, res) => {
    const id = validId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid sub-category id' });
    const invalid = validateBody(req.body);
    if (invalid) return res.status(400).json({ message: invalid });
    try {
        const oldImage = await modelGetSubCategoryImage(id);
        if (oldImage === undefined) return res.status(404).json({ message: 'Sub-category not found' });

        const updated = await modelUpdateSubCategory(id, toFields(req.body));
        if (!updated) return res.status(404).json({ message: 'Sub-category not found' });

        // image replaced or removed → delete the old file from Cloudinary (after the DB save)
        if (oldImage && oldImage !== (req.body.image || null)) await deleteImageByUrl(oldImage);

        return res.status(200).json({ message: 'Sub-category updated successfully' });
    } catch (error) {
        return sendSaveError(res, error, 'updateSubcategory');
    }
};

// POST /api/admin/deletesubcategory/:id
const deleteSubcategory = async (req, res) => {
    const id = validId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid sub-category id' });
    try {
        const oldImage = await modelGetSubCategoryImage(id);
        const deleted = await modelDeleteSubCategory(id);
        if (!deleted) return res.status(404).json({ message: 'Sub-category not found' });

        // row is gone → now delete its image from Cloudinary
        await deleteImageByUrl(oldImage);

        return res.status(200).json({ message: 'Sub-category deleted successfully' });
    } catch (error) {
        if (error.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({ message: 'This sub-category is in use and cannot be deleted' });
        }
        console.error('deleteSubcategory error:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

module.exports = { addSubcategory, getSubcategories, updateSubcategory, deleteSubcategory };
