// server/controllers/paymentController.js
// Online payment with Cashfree, for the logged-in customer.
// req.user.id always comes from the login token (`protect` middleware), never from the request body.
const { modelCreatePendingOrder, modelCancelOrder, modelGetOrder } = require('../models/Order');
const { modelCreatePayment, modelFindPaymentForOrder, modelCompletePayment, modelFailPayment } = require('../models/Payment');
const { findById } = require('../models/User');
const { createCashfreeOrder, getCashfreeOrder, getCashfreeSuccessfulPayment } = require('../services/cashfree');

// '+91 98765 43210' / '919876543210' / '09876543210' -> '9876543210'; anything else -> null
const tenDigitPhone = (phone) => {
    let digits = String(phone ?? '').replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
    if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
    return /^\d{10}$/.test(digits) ? digits : null;
};

// A gateway (Cashfree) failure is a 502 Bad Gateway: "a service we depend on failed", not our bug
const gatewayError = (res, error, fallback) => {
    if (error.message?.startsWith('Cashfree')) {
        return res.status(502).json({ message: 'The payment service is not responding. Please try again.' });
    }
    return res.status(500).json({ message: fallback });
};

//=======================POST /api/payments/create-order===========================//
// Steps 1-4 of the flow: our order from the cart -> Cashfree order -> reply with payment_session_id
const createPaymentOrder = async (req, res) => {
    let order; // outside `try` so `catch` can cancel it if a later step fails
    try {
        // 0. Cashfree needs the customer's phone, so check it BEFORE creating anything
        const user = await findById(req.user.id);
        if (!user) {
            return res.status(401).json({ message: 'Session expired, please log in again' });
        }
        const phone = tenDigitPhone(user.phone);
        if (!phone) {
            return res.status(400).json({ message: 'Please add a valid 10-digit phone number to your account before paying.' });
        }

        // 1. our order, built from the cart IN THE DATABASE (so the price can't be faked)
        order = await modelCreatePendingOrder(req.user.id);
        if (!order) {
            return res.status(400).json({ message: 'Your cart is empty' });
        }

        // 2. register it with Cashfree. Amount in RUPEES: no currency conversion any more.
        //    gateway order id must be unique per attempt; our order id already is.
        const gatewayOrderId = `order_${order.id}`;
        const cf = await createCashfreeOrder({
            gatewayOrderId,
            amount: order.total,
            customer: { id: user.id, name: user.name, email: user.email, phone },
        });

        // 3. remember the attempt
        await modelCreatePayment({ orderId: order.id, gatewayOrderId, amount: order.total, currency: 'INR' });

        // 4. the frontend opens Cashfree's checkout with paymentSessionId
        return res.status(201).json({
            message: 'Payment started',
            orderId: order.id,
            paymentSessionId: cf.paymentSessionId,
            amount: order.total,
            currency: 'INR',
        });
    } catch (error) {
        if (order) {
            modelCancelOrder(order.id).catch(() => {}); // don't leave it stuck in 'pending_payment'
        }
        console.error('createPaymentOrder error:', error);
        return gatewayError(res, error, 'Internal server error');
    }
};

//=======================POST /api/payments/verify   body: { "orderId": 42 }===========================//
// Steps 6-7: after the checkout popup closes, ask CASHFREE (not the browser) whether it was paid.
const verifyPayment = async (req, res) => {
    const orderId = Number(req.body?.orderId);
    if (!Number.isInteger(orderId) || orderId <= 0) {
        return res.status(400).json({ message: 'orderId must be a positive whole number' });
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

        // 3. THE PROOF: ask Cashfree directly
        const cfOrder = await getCashfreeOrder(payment.gatewayOrderId);

        if (cfOrder.status === 'ACTIVE') {
            // popup closed without paying (or payment still processing): nothing changes, cart stays
            return res.status(409).json({ message: 'Payment not completed. Your cart is unchanged.', status: 'ACTIVE' });
        }
        if (cfOrder.status !== 'PAID') {
            // EXPIRED / TERMINATED: this attempt can never be paid
            await modelFailPayment(payment.id);
            return res.status(409).json({ message: 'This payment expired. Please try again.', status: cfOrder.status });
        }

        // 4. extra check: Cashfree's amount must equal what we asked for
        if (Math.round(cfOrder.amount * 100) !== Math.round(Number(payment.amount) * 100)) {
            console.error('verifyPayment AMOUNT MISMATCH', { orderId, expected: payment.amount, got: cfOrder.amount });
            return res.status(409).json({ message: 'Payment amount mismatch. Please contact support.' });
        }

        // 5. the gateway's payment id (needed for refunds), then mark everything done in one transaction
        const cfPayment = await getCashfreeSuccessfulPayment(payment.gatewayOrderId);
        await modelCompletePayment({
            paymentId: payment.id,
            orderId,
            userId: req.user.id,
            gatewayPaymentId: cfPayment?.cfPaymentId ?? null,
        });

        return res.status(200).json({ message: 'Payment successful', order: await modelGetOrder(orderId) });
    } catch (error) {
        console.error('verifyPayment error:', error);
        return gatewayError(res, error, 'Internal server error');
    }
};

module.exports = { createPaymentOrder, verifyPayment };
