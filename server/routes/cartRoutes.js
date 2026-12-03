// server/routes/cartRoutes.js
// Everything under /api/cart — the customer must be logged in
const express = require('express');
const { protect } = require('../middleware/auth');
const { getCart, addToCart, updateQuantity, removeFromCart } = require('../controllers/cartController');

const router = express.Router();

router.use(protect); // every cart route needs a customer token

router.get('/', getCart);                       // GET    /api/cart
router.post('/items', addToCart);               // POST   /api/cart/items        { foodId }
router.patch('/items/:foodId', updateQuantity);  // PATCH  /api/cart/items/:foodId { quantity }
router.delete('/items/:foodId', removeFromCart); // DELETE /api/cart/items/:foodId

module.exports = router;
