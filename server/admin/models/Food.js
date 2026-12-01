const { pool } = require('../../db');

const DIETARY_TYPES = ['Vegetarian', 'Non-Vegetarian'];
const STATUSES = ['active', 'inactive'];

// Insert one food item, returns the new id
const modelAddFood = async ({ categoryId, name, description, price, dietaryType, imageUrl, imagePublicId, status }) => {
    const [result] = await pool.query(
        `INSERT INTO food_items
           (category_id, name, description, price, dietary_type, image_url, image_public_id, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [categoryId ?? null, name.trim(), description ?? null, price, dietaryType,
         imageUrl ?? null, imagePublicId ?? null, status ?? 'active']
    );
    return result.insertId;
}

// One page of food items (with their category name) + the total count
const modelGetFoods = async ({ limit = 10, offset = 0 } = {}) => {
    const [rows] = await pool.query(
        `SELECT f.id, f.name, f.description, f.price, f.dietary_type AS dietaryType,
                f.image_url AS image, f.status, f.category_id AS categoryId, c.name AS categoryName
           FROM food_items f
           LEFT JOIN categories c ON c.id = f.category_id
          ORDER BY f.id
          LIMIT ? OFFSET ?`,
        [limit, offset]
    );
    const [[{ total }]] = await pool.query("SELECT COUNT(*) AS total FROM food_items");
    return { rows, total };
}

module.exports = { DIETARY_TYPES, STATUSES, modelAddFood, modelGetFoods };
