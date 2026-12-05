// server/controllers/createOrder.js
// POST /api/payments/create-order — start a PayPal payment for the logged-in customer's cart.
// req.user.id comes from the `protect` middleware (the login token), never from the request body.
const { modelCreatePendingOrder, modelCancelOrder } = require('../models/Order');
const { modelCreatePayment } = require('../models/Payment');
const { createPayPalOrder } = require('../services/paypal');

// Prices are in rupees, but the PayPal sandbox is charged in USD (training app).
// Fixed rate, changeable with PAYPAL_INR_PER_USD in server/.env.
// A real app would use a live exchange rate, or a gateway that accepts INR.
const CURRENCY = 'USD';
const INR_PER_USD = Number(process.env.PAYPAL_INR_PER_USD) || 85;

// 1500000 paise (₹15,000) -> '176.47'
// Work in whole cents, then format with exactly 2 decimals: PayPal rejects '176.4705'.
const paiseToUsd = (paise) => {
    const cents = Math.max(Math.round(paise / INR_PER_USD), 1); // never less than $0.01
    return (cents / 100).toFixed(2);
};

const createOrder = async (req, res) => {
    let order; // kept outside `try` so `catch` can cancel it if a later step fails

    try {
        // 1. our order, built from the cart IN THE DATABASE (not req.body, so the price can't be faked)
        order = await modelCreatePendingOrder(req.user.id);
        if (!order) {
            return res.status(400).json({ message: 'Your cart is empty' });
        }

        // 2. rupees -> dollars string
        const amount = paiseToUsd(order.totalPaise);

        // 3. ask PayPal to create its order. reference_id = our order id, so the two are linked.
        const paypalOrderId = await createPayPalOrder(amount, CURRENCY, String(order.id));

        // 4. save this payment attempt as 'pending'
        await modelCreatePayment({ orderId: order.id, paypalOrderId, amount, currency: CURRENCY });

        // 5. the frontend opens the PayPal popup with paypalOrderId
        return res.status(201).json({
            message: 'Payment started',
            orderId: order.id,
            paypalOrderId,
            amount,
            currency: CURRENCY,
            totalInr: order.total,
        });
    } catch (error) {
        // a step after (1) failed: don't leave our order stuck in 'pending_payment'
        if (order) {
            modelCancelOrder(order.id).catch(() => {});
        }
        console.error('createOrder (PayPal) error:', error);

        // 502 Bad Gateway = "a service we depend on (PayPal) failed", not a bug in our code
        if (error.message?.startsWith('PayPal')) {
            return res.status(502).json({ message: 'Could not start the PayPal payment. Please try again.' });
        }
        return res.status(500).json({ message: 'Internal server error' });
    }
};

module.exports = { createOrder };
