
const {
    modelNameValidation,
    modelAddCategories,
    modelGetCategories,
    modelUpdateCategory,
    modelDeleteCategory,
    modelGetCategoryImage,
} = require("../models/Categories");
const { modelGetSubCategoryImagesByCategory } = require("../models/subCategories");
const { deleteImageByUrl } = require("../../config/cloudinary");

const addCategories = async (req, res) => {

    try {
        const { name, description, status, image } = req.body;
        const nameValidation = modelNameValidation(name);

        if (!nameValidation) {
            return res.status(400).json({
                message: 'please enter valid name'
            })
        }
        const AddCategories = await modelAddCategories({ name, description, status, image })
        return res.status(201).json({
            message: 'Category added successfully',
            AddCategories
        })
    }
    catch (error) {
        console.error('addCategories error:', error);
        return res.status(500).json({
            message: 'Internal server error',
        });
    }
}

// GET /api/admin/getcategories?page=1&limit=10
const getCategories = async (req,res)=>{
    // page starts at 1; limit is capped at 50 so nobody can ask for everything at once
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);
    const offset = (page - 1) * limit;
    try{
        const { rows, total } = await modelGetCategories({ limit, offset });
        return res.status(200).json({
            message:'Category Get',
            getCategories: rows,
            page,
            limit,
            total,
            hasMore: offset + rows.length < total,
        });
    }
    catch (error) {
        console.error('getCategories error:', error);
        return res.status(500).json({
            message: 'Internal server error',
        });
    }
}


// POST /api/admin/updatecategories/:id
const updateCategory = async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'Invalid category id' });
    }
    const { name, description, status, image } = req.body;
    if (!modelNameValidation(name)) {
        return res.status(400).json({ message: 'please enter valid name' });
    }
    if (status && !['active', 'inactive'].includes(status)) {
        return res.status(400).json({ message: 'Status must be active or inactive' });
    }
    try {
        const oldImage = await modelGetCategoryImage(id);
        if (oldImage === undefined) {
            return res.status(404).json({ message: 'Category not found' });
        }
        const updated = await modelUpdateCategory(id, { name, description, status, image });
        if (!updated) {
            return res.status(404).json({ message: 'Category not found' });
        }
        // image replaced or removed → delete the old file from Cloudinary (after the DB save)
        if (oldImage && oldImage !== (image || null)) await deleteImageByUrl(oldImage);

        return res.status(200).json({ message: 'Category updated successfully' });
    }
    catch (error) {
        if (error.message === 'Category already exists') {
            return res.status(409).json({ message: 'A category with this name already exists' });
        }
        console.error('updateCategory error:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
}

// POST /api/admin/deletecategories/:id
const deleteCategory = async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'Invalid category id' });
    }
    try {
        // collect the images first: the category's own + its sub-categories' (deleted with it by CASCADE)
        const oldImage = await modelGetCategoryImage(id);
        const subImages = await modelGetSubCategoryImagesByCategory(id);

        const deleted = await modelDeleteCategory(id);
        if (!deleted) {
            return res.status(404).json({ message: 'Category not found' });
        }
        // rows are gone → now delete their images from Cloudinary
        await Promise.all([oldImage, ...subImages].map(deleteImageByUrl));

        return res.status(200).json({ message: 'Category deleted successfully' });
    }
    catch (error) {
        if (error.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({ message: 'This category is in use and cannot be deleted' });
        }
        console.error('deleteCategory error:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
}


module.exports = { addCategories, getCategories, updateCategory, deleteCategory };


