// server/routes/paymentRoutes.js
// Everything under /api/payments — online payment with Razorpay. The customer must be logged in.
const express = require('express');
const { protect } = require('../middleware/auth');
const { createPaymentOrder, verifyPayment, paymentWebhook } = require('../controllers/paymentController');

const router = express.Router();
router.post('/webhook',paymentWebhook);

router.use(protect);

router.post('/create-order', createPaymentOrder); // POST /api/payments/create-order  -> { orderId, paymentSessionId }
router.post('/verify', verifyPayment);            // POST /api/payments/verify { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } -> { order }

module.exports = router;
