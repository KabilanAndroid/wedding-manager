// server/controllers/paymentController.js
// Online payment with Razorpay, for the logged-in customer.
// req.user.id always comes from the login token (`protect` middleware), never from the request body.
const { modelCreatePendingOrder, modelCancelOrder, modelGetOrder } = require('../models/Order');
const { modelCreatePayment, modelFindPaymentForOrder, modelCompletePayment } = require('../models/Payment');
const { findById } = require('../models/User');
const { createRazorpayOrder, isValidSignature } = require('../services/razorpay');

// '+91 98765 43210' / '919876543210' / '09876543210' -> '9876543210'; anything else -> null
// (only used to pre-fill the checkout form; Razorpay asks the customer if it's missing)
const tenDigitPhone = (phone) => {
    let digits = String(phone ?? '').replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
    if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
    return /^\d{10}$/.test(digits) ? digits : null;
};

// A gateway (Razorpay) failure is a 502 Bad Gateway: "a service we depend on failed", not our bug
const gatewayError = (res, error, fallback) => {
    if (error.message?.startsWith('Razorpay')) {
        return res.status(502).json({ message: 'The payment service is not responding. Please try again.' });
    }
    return res.status(500).json({ message: fallback });
};

//=======================POST /api/payments/create-order===========================//
// Our order from the cart -> Razorpay order -> reply with what the checkout popup needs
const createPaymentOrder = async (req, res) => {
    let order; // outside `try` so `catch` can cancel it if a later step fails
    try {
        const user = await findById(req.user.id);
        if (!user) {
            return res.status(401).json({ message: 'Session expired, please log in again' });
        }

        // 1. our order, built from the cart IN THE DATABASE (so the price can't be faked)
        order = await modelCreatePendingOrder(req.user.id);
        if (!order) {
            return res.status(400).json({ message: 'Your cart is empty' });
        }

        // 2. register it with Razorpay. Amount in PAISE: totalPaise is already whole paise from the DB.
        //    Razorpay makes its own order id; ours goes in `receipt` (and notes, for the dashboard).
        const rz = await createRazorpayOrder({
            amountPaise: order.totalPaise,
            receipt: `order_${order.id}`,
            notes: { orderId: String(order.id), userId: String(user.id) },
        });

        // 3. remember the attempt: OUR order id + RAZORPAY's order id, amount in rupees
        await modelCreatePayment({
            orderId: order.id,
            gatewayOrderId: rz.razorpayOrderId,
            amount: order.total,
            currency: 'INR',
            provider: 'razorpay',
        });

        // 4. everything the browser needs to open Razorpay's checkout.
        //    keyId is PUBLIC (like a username); the secret never leaves the server.
        return res.status(201).json({
            message: 'Payment started',
            orderId: order.id,
            razorpayOrderId: rz.razorpayOrderId,
            amount: rz.amountPaise,
            currency: rz.currency,
            keyId: process.env.RAZORPAY_KEY_ID,
            prefill: { name: user.name, email: user.email, contact: tenDigitPhone(user.phone) ?? '' },
        });
    } catch (error) {
        if (order) {
            modelCancelOrder(order.id).catch(() => {}); // don't leave it stuck in 'pending_payment'
        }
        console.error('createPaymentOrder error:', error);
        return gatewayError(res, error, 'Internal server error');
    }
};

//=======================POST /api/payments/verify===========================//
// body: { orderId: 42, razorpay_order_id, razorpay_payment_id, razorpay_signature }
// The last three come from Razorpay's checkout `handler` after a successful payment.
const verifyPayment = async (req, res) => {
    const orderId = Number(req.body?.orderId);
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body ?? {};

    if (!Number.isInteger(orderId) || orderId <= 0) {
        return res.status(400).json({ message: 'orderId must be a positive whole number' });
    }
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
        return res.status(400).json({ message: 'Missing payment details' });
    }

    try {
        // 1. find the attempt, only among THIS user's orders
        const payment = await modelFindPaymentForOrder(orderId, req.user.id);
        if (!payment) {
            return res.status(404).json({ message: 'Payment not found' });
        }

        // 2. already confirmed earlier (double click, page refresh): just answer again
        if (payment.paymentStatus === 'completed') {
            return res.status(200).json({ message: 'Payment successful', order: await modelGetOrder(orderId) });
        }

        // 3. the Razorpay order that was paid must be the one WE created for this order.
        //    Otherwise someone could pay ₹1 for a different order and send its signature here.
        if (razorpay_order_id !== payment.gatewayOrderId) {
            return res.status(400).json({ message: 'This payment does not belong to this order' });
        }

        // 4. THE PROOF: the signature only matches if Razorpay really confirmed this payment
        if (!isValidSignature({
            razorpayOrderId: razorpay_order_id,
            razorpayPaymentId: razorpay_payment_id,
            signature: razorpay_signature,
        })) {
            return res.status(400).json({ message: 'Payment could not be verified' });
        }

        // 5. one transaction: payment completed (+ Razorpay's payment id for refunds),
        //    order placed, paid items removed from the cart. Safe to run twice.
        await modelCompletePayment({
            paymentId: payment.id,
            orderId,
            userId: req.user.id,
            gatewayPaymentId: razorpay_payment_id,
        });

        return res.status(200).json({ message: 'Payment successful', order: await modelGetOrder(orderId) });
    } catch (error) {
        console.error('verifyPayment error:', error);
        return gatewayError(res, error, 'Internal server error');
    }
};

const paymentWebhook = async(req,res) =>{
    console.log(req.headers['x-razorpay-signature'])
    console.log(req.rawBody?.length)
    return res.status(200).json({ ok: true })
}

module.exports = { createPaymentOrder, verifyPayment, paymentWebhook };
