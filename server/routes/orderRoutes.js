// server/routes/orderRoutes.js
// Everything under /api/orders — the customer must be logged in
const express = require('express');
const { protect } = require('../middleware/auth');
const { placeOrder } = require('../controllers/orderController');

const router = express.Router();

router.use(protect);

router.post('/', placeOrder); // POST /api/orders  (checkout: cart -> order)

module.exports = router;
