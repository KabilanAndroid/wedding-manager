// server/models/Cart.js
// All SQL for the cart_items table (see migration 009)
const { pool } = require('../db');

// Everything in one user's cart, with the food details the cart page needs.
// Items the admin switched to 'inactive' are left out, so customers can't order them.
const modelGetCart = async (userId) => {
    const [rows] = await pool.query(
        `SELECT f.id AS foodId, f.name, f.item_type AS itemType, f.dietary_type AS dietaryType,
                f.price, f.image_url AS image, c.quantity, c.created_at AS addedAt
           FROM cart_items c
           JOIN food_items f ON f.id = c.food_id
          WHERE c.user_id = ? AND f.status = 'active'
          ORDER BY c.created_at DESC`,
        [userId]
    );
    return rows;
};

// true if the food exists and customers are allowed to see it
const modelFoodIsAvailable = async (foodId) => {
    const [[row]] = await pool.query(
        `SELECT id FROM food_items WHERE id = ? AND status = 'active'`,
        [foodId]
    );
    return Boolean(row);
};

// Add one item. If it's already in the cart nothing changes (the UNIQUE key catches the duplicate).
const modelAddToCart = async (userId, foodId) => {
    await pool.query(
        `INSERT INTO cart_items (user_id, food_id) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE user_id = user_id`,
        [userId, foodId]
    );
};

// Change how many plates of one item. Returns false if the item isn't in the cart.
const modelSetQuantity = async (userId, foodId, quantity) => {
    const [result] = await pool.query(
        `UPDATE cart_items SET quantity = ? WHERE user_id = ? AND food_id = ?`,
        [quantity, userId, foodId]
    );
    return result.affectedRows > 0;
};

// Remove one item. Returns true if a row was actually deleted.
const modelRemoveFromCart = async (userId, foodId) => {
    const [result] = await pool.query(
        `DELETE FROM cart_items WHERE user_id = ? AND food_id = ?`,
        [userId, foodId]
    );
    return result.affectedRows > 0;
};

module.exports = { modelGetCart, modelFoodIsAvailable, modelAddToCart, modelSetQuantity, modelRemoveFromCart };
