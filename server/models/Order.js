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

/**
 * Online payment (Cashfree), step 1: make a 'pending_payment' order from the cart.
 *
 * Same as modelPlaceOrder, with two differences:
 *  - status is 'pending_payment' (the customer hasn't paid yet)
 *  - the cart is NOT emptied: that only happens after the payment gateway confirms the money arrived
 *
 * If the customer clicks Pay, closes the payment popup and clicks Pay again, every click
 * makes a new order. So this user's older unpaid orders are cancelled first, leaving
 * only one pending order at a time.
 *
 * Returns the new order (total in rupees, plus totalPaise), or null if the cart was empty.
 */
const modelCreatePendingOrder = async (userId) => {
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();

        // 1. read the cart (locked until we finish, same as modelPlaceOrder)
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

        // 2. cancel this user's older unpaid orders, and fail their payment attempts
        await conn.query(
            `UPDATE orders SET status = 'cancelled' WHERE user_id = ? AND status = 'pending_payment'`,
            [userId]
        );
        await conn.query(
            `UPDATE orders_payment p
               JOIN orders o ON o.id = p.order_id
                SET p.payment_status = 'failed'
              WHERE o.user_id = ? AND o.status = 'cancelled' AND p.payment_status = 'pending'`,
            [userId]
        );

        // 3. total in paise (whole numbers), same as modelPlaceOrder
        const totalPaise = lines.reduce(
            (sum, l) => sum + Math.round(Number(l.price) * 100) * l.quantity, 0
        );
        const total = totalPaise / 100;

        // 4. the order, as 'pending_payment'
        const [orderResult] = await conn.query(
            `INSERT INTO orders (user_id, total, status) VALUES (?, ?, 'pending_payment')`,
            [userId, total]
        );
        const orderId = orderResult.insertId;

        // 5. copy the cart lines into order_items (prices frozen at this moment)
        await conn.query(
            `INSERT INTO order_items (order_id, food_id, name, item_type, dietary_type, price, quantity)
             VALUES ?`,
            [lines.map((l) => [orderId, l.foodId, l.name, l.itemType, l.dietaryType, l.price, l.quantity])]
        );

        // (no DELETE FROM cart_items here: the customer hasn't paid yet)

        await conn.commit();
        return { id: orderId, status: 'pending_payment', total, totalPaise, items: lines };
    } catch (error) {
        await conn.rollback();
        throw error;
    } finally {
        conn.release();
    }
};

/** Mark an order cancelled, e.g. when the payment gateway refuses to create the payment. */
const modelCancelOrder = async (orderId) => {
    await pool.query(`UPDATE orders SET status = 'cancelled' WHERE id = ?`, [orderId]);
};

/** One order with its items, in the shape the frontend's "Payment successful" screen uses. */
const modelGetOrder = async (orderId) => {
    const [[order]] = await pool.query(`SELECT id, status, total FROM orders WHERE id = ?`, [orderId]);
    if (!order) return null;
    const [items] = await pool.query(
        `SELECT food_id AS foodId, name, item_type AS itemType, dietary_type AS dietaryType, price, quantity
           FROM order_items WHERE order_id = ?`,
        [orderId]
    );
    return { id: order.id, status: order.status, total: Number(order.total), items };
};

module.exports = { modelPlaceOrder, modelCreatePendingOrder, modelCancelOrder, modelGetOrder };
