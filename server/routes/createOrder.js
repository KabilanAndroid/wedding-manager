const express = require('express');
const { protect } = require('../middleware/auth');
const {createOrder} = require('../controllers/createOrder')


const router = express.Router();

router.use(protect);


router.post('/', createOrder); // POST /api/payments/create-order  (start a PayPal payment)

module.exports = router;