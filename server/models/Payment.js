// server/models/Payment.js
// All SQL for the orders_payment table (migrations 012 + 014 + 015): one row per payment ATTEMPT
const { pool } = require('../db');

// Save a new attempt as 'pending' (gateway order created, customer hasn't paid yet)
const modelCreatePayment = async ({ orderId, gatewayOrderId, amount, currency, provider = 'razorpay' }) => {
    const [result] = await pool.query(
        `INSERT INTO orders_payment (order_id, provider, gateway_order_id, amount, currency) VALUES (?, ?, ?, ?, ?)`,
        [orderId, provider, gatewayOrderId, amount, currency]
    );
    return result.insertId;
};

// The latest Razorpay attempt for one of THIS user's orders (joining orders stops a user
// from verifying someone else's order by guessing its id). null if there is none.
const modelFindPaymentForOrder = async (orderId, userId) => {
    const [[row]] = await pool.query(
        `SELECT p.id, p.order_id AS orderId, p.gateway_order_id AS gatewayOrderId,
                p.payment_status AS paymentStatus, p.amount, o.status AS orderStatus
           FROM orders_payment p
           JOIN orders o ON o.id = p.order_id
          WHERE p.order_id = ? AND o.user_id = ? AND p.provider = 'razorpay'
          ORDER BY p.id DESC
          LIMIT 1`,
        [orderId, userId]
    );
    return row ?? null;
};

// For the WEBHOOK: Razorpay only tells us its own order id ('order_N8x...'), not our order or user.
// Joining orders gives the user_id, which modelCompletePayment needs to clean the right cart.
// null if this Razorpay order isn't one of ours.
const modelFindPaymentByGatewayOrderId = async (gatewayOrderId) => {
    const [[row]] = await pool.query(
        `SELECT p.id, p.order_id AS orderId, o.user_id AS userId,
                p.payment_status AS paymentStatus, p.amount
           FROM orders_payment p
           JOIN orders o ON o.id = p.order_id
          WHERE p.gateway_order_id = ? AND p.provider = 'razorpay'`,
        [gatewayOrderId]
    );
    return row ?? null;
};

/**
 * The gateway confirmed the money arrived. In ONE transaction:
 *  1. payment  -> 'completed' (+ the gateway's payment id and the time)
 *  2. order    -> 'placed'
 *  3. cart     -> remove the items that were in this order
 *
 * Safe to call twice (a double click, verify + webhook): only a 'pending' or 'failed' attempt
 * changes, never a 'completed' one, so only the first call does anything. Returns true if this call did it.
 *
 * Why 'failed' too: an attempt is marked failed when the customer clicks Pay again (the old
 * order gets cancelled). If the gateway later says that old attempt WAS captured, the money
 * was really taken, so the gateway's word wins and the payment + order are completed after all.
 */
const modelCompletePayment = async ({ paymentId, orderId, userId, gatewayPaymentId }) => {
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();

        const [paid] = await conn.query(
            `UPDATE orders_payment
                SET payment_status = 'completed', gateway_payment_id = ?, paid_at = NOW()
              WHERE id = ? AND payment_status IN ('pending', 'failed')`,
            [gatewayPaymentId, paymentId]
        );
        if (paid.affectedRows === 0) {
            await conn.rollback(); // already completed by an earlier call
            return false;
        }

        // 'cancelled' is included on purpose: if the customer paid in an older attempt that we
        // had cancelled (they clicked Pay twice), the money was still taken, so the order stands.
        await conn.query(
            `UPDATE orders SET status = 'placed' WHERE id = ? AND status IN ('pending_payment', 'cancelled')`,
            [orderId]
        );

        // Only remove what was paid for: anything added to the cart since stays there.
        await conn.query(
            `DELETE c FROM cart_items c
               JOIN order_items oi ON oi.food_id = c.food_id
              WHERE c.user_id = ? AND oi.order_id = ?`,
            [userId, orderId]
        );

        await conn.commit();
        return true;
    } catch (error) {
        await conn.rollback();
        throw error;
    } finally {
        conn.release();
    }
};

// Payment ended without money (expired / terminated at the gateway)
const modelFailPayment = async (paymentId) => {
    await pool.query(
        `UPDATE orders_payment SET payment_status = 'failed' WHERE id = ? AND payment_status = 'pending'`,
        [paymentId]
    );
};

module.exports = {
    modelCreatePayment,
    modelFindPaymentForOrder,
    modelFindPaymentByGatewayOrderId,
    modelCompletePayment,
    modelFailPayment,
};
