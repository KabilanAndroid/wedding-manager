// server/routes/paymentRoutes.js
// Everything under /api/payments — online payment with Cashfree. The customer must be logged in.
const express = require('express');
const { protect } = require('../middleware/auth');
const { createPaymentOrder, verifyPayment } = require('../controllers/paymentController');

const router = express.Router();

router.use(protect);

router.post('/create-order', createPaymentOrder); // POST /api/payments/create-order  -> { orderId, paymentSessionId }
router.post('/verify', verifyPayment);            // POST /api/payments/verify { orderId } -> { order } once Cashfree says PAID

module.exports = router;
