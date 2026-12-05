const { pool } = require('../../db');

const cleanStatus = (status) => (status === 'inactive' ? 'inactive' : 'active');

// Add one sub-category; returns the new id.
// Throws 'Sub-category already exists' if the same category already has this name.
const modelAddSubCategories = async ({ name, categoryId, description, price, image, status }) => {
    const [rows] = await pool.query(
        'SELECT id FROM sub_categories WHERE category_id = ? AND name = ?',
        [categoryId, name.trim()]
    );
    if (rows.length > 0) {
        throw new Error('Sub-category already exists');
    }

    const [result] = await pool.query(
        'INSERT INTO sub_categories (category_id, name, description, price, image_url, status) VALUES (?, ?, ?, ?, ?, ?)',
        [categoryId, name.trim(), description || null, price ?? 0, image || null, cleanStatus(status)]
    );
    return result.insertId;
};

// One page of sub-categories (with the parent category's name) + total count.
// categoryId given → only that category's items. Cheapest first.
const modelGetSubCategories = async ({ limit = 5, offset = 0, categoryId = null } = {}) => {
    const where = categoryId ? 'WHERE s.category_id = ?' : '';
    const filter = categoryId ? [categoryId] : [];

    const [rows] = await pool.query(
        `SELECT s.id, s.name, s.category_id AS categoryId, c.name AS categoryName,
                s.description, s.price, s.image_url AS image, s.status
           FROM sub_categories s
           JOIN categories c ON c.id = s.category_id
          ${where}
          ORDER BY s.price ASC, s.id ASC
          LIMIT ? OFFSET ?`,
        [...filter, limit, offset]
    );
    const [[{ total }]] = await pool.query(
        `SELECT COUNT(*) AS total FROM sub_categories s ${where}`,
        filter
    );
    return { rows, total };
};

// Returns false when no sub-category has this id
const modelUpdateSubCategory = async (id, { name, categoryId, description, price, image, status }) => {
    // another sub-category (not this one) in the same category already using the name?
    const [rows] = await pool.query(
        'SELECT id FROM sub_categories WHERE category_id = ? AND name = ? AND id <> ?',
        [categoryId, name.trim(), id]
    );
    if (rows.length > 0) {
        throw new Error('Sub-category already exists');
    }
    const [result] = await pool.query(
        `UPDATE sub_categories
            SET category_id = ?, name = ?, description = ?, price = ?, image_url = ?, status = ?
          WHERE id = ?`,
        [categoryId, name.trim(), description || null, price ?? 0, image || null, cleanStatus(status), id]
    );
    return result.affectedRows > 0;
};

// Returns false when no sub-category has this id
const modelDeleteSubCategory = async (id) => {
    const [result] = await pool.query('DELETE FROM sub_categories WHERE id = ?', [id]);
    return result.affectedRows > 0;
};

// Saved image URL of one sub-category; undefined when the id does not exist
const modelGetSubCategoryImage = async (id) => {
    const [rows] = await pool.query('SELECT image_url FROM sub_categories WHERE id = ?', [id]);
    return rows[0] ? rows[0].image_url : undefined;
};

// Image URLs of every sub-category under one category (deleted with it by ON DELETE CASCADE)
const modelGetSubCategoryImagesByCategory = async (categoryId) => {
    const [rows] = await pool.query(
        'SELECT image_url FROM sub_categories WHERE category_id = ? AND image_url IS NOT NULL',
        [categoryId]
    );
    return rows.map((r) => r.image_url);
};

module.exports = {
    modelGetSubCategoryImage,
    modelGetSubCategoryImagesByCategory,
    modelAddSubCategories,
    modelGetSubCategories,
    modelUpdateSubCategory,
    modelDeleteSubCategory,
};
