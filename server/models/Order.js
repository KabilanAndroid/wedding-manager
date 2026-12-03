// server/models/Order.js
// All SQL for the orders and order_items tables (see migration 010)
const { pool } = require('../db');

/**
 * Turn the user's cart into an order.
 *
 * Runs as one TRANSACTION: either every step below happens, or none of them do.
 * (Without it, a crash halfway could leave an order with no items, or an order
 * placed but the cart not emptied.)
 *
 * Returns the new order, or null if the cart was empty.
 */
const modelPlaceOrder = async (userId) => {
    const conn = await pool.getConnection(); // a transaction must use ONE connection throughout
    try {
        await conn.beginTransaction();

        // 1. read the cart. FOR UPDATE locks these rows until we finish, so if the user
        //    double-clicks Checkout, the second request waits, then finds an empty cart.
        const [lines] = await conn.query(
            `SELECT c.food_id AS foodId, f.name, f.item_type AS itemType,
                    f.dietary_type AS dietaryType, f.price, c.quantity
               FROM cart_items c
               JOIN food_items f ON f.id = c.food_id
              WHERE c.user_id = ? AND f.status = 'active'
              FOR UPDATE`,
            [userId]
        );
        if (lines.length === 0) {
            await conn.rollback();
            return null;
        }

        // 2. total = sum of price x quantity. Done in paise (whole numbers) to avoid
        //    floating-point errors like 0.1 + 0.2 = 0.30000000000000004
        const totalPaise = lines.reduce(
            (sum, l) => sum + Math.round(Number(l.price) * 100) * l.quantity, 0
        );
        const total = totalPaise / 100;

        // 3. the order itself
        const [orderResult] = await conn.query(
            `INSERT INTO orders (user_id, total) VALUES (?, ?)`,
            [userId, total]
        );
        const orderId = orderResult.insertId;

        // 4. copy each cart line into order_items (one INSERT with many rows)
        await conn.query(
            `INSERT INTO order_items (order_id, food_id, name, item_type, dietary_type, price, quantity)
             VALUES ?`,
            [lines.map((l) => [orderId, l.foodId, l.name, l.itemType, l.dietaryType, l.price, l.quantity])]
        );

        // 5. empty the cart
        await conn.query(`DELETE FROM cart_items WHERE user_id = ?`, [userId]);

        await conn.commit(); // make all of the above permanent together
        return { id: orderId, status: 'placed', total, items: lines };
    } catch (error) {
        await conn.rollback(); // undo everything from this transaction
        throw error;
    } finally {
        conn.release(); // give the connection back to the pool
    }
};

module.exports = { modelPlaceOrder };
