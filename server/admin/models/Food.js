// server/admin/models/Food.js
// All SQL for the food_items table (see migrations 004, 006 and 008)
const { pool } = require('../../db');

const DIETARY_TYPES = ['Vegetarian', 'Non-Vegetarian'];
const STATUSES = ['active', 'inactive'];
const ITEM_TYPES = ['single', 'combo']; // single dish, or a combo / meal package

// Save one food item, returns its new id
const modelAddFood = async ({ categoryId, name, itemType, description, price, dietaryType, imageUrl, imagePublicId, status }) => {
    const [result] = await pool.query(
        `INSERT INTO food_items
           (category_id, name, item_type, description, price, dietary_type, image_url, image_public_id, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [categoryId ?? null, name.trim(), itemType ?? 'single', description ?? null, price, dietaryType,
         imageUrl ?? null, imagePublicId ?? null, status ?? 'active']
    );
    return result.insertId;
};

// One page of food items + the total count (for "is there more?")
// Pass categoryId to only get the foods in that category
// Pass status ('active') to hide items the admin switched off (used by the customer site)
const modelGetFoods = async ({ limit = 10, offset = 0, categoryId, status } = {}) => {
    const conditions = [];
    const params = [];
    if (categoryId) { conditions.push('f.category_id = ?'); params.push(categoryId); }
    if (status) { conditions.push('f.status = ?'); params.push(status); }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows] = await pool.query(
        `SELECT f.id, f.category_id AS categoryId, c.name AS categoryName,
                f.name, f.item_type AS itemType, f.description, f.price, f.dietary_type AS dietaryType,
                f.image_url AS image, f.status
           FROM food_items f
           LEFT JOIN categories c ON c.id = f.category_id
           ${where}
          ORDER BY f.id DESC
          LIMIT ? OFFSET ?`,
        [...params, limit, offset]
    );
    const [[{ total }]] = await pool.query(
        `SELECT COUNT(*) AS total FROM food_items f ${where}`,
        params
    );
    return { rows, total };
};

module.exports = { DIETARY_TYPES, STATUSES, ITEM_TYPES, modelAddFood, modelGetFoods };
