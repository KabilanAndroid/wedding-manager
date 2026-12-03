// server/controllers/cartController.js
// The logged-in user's cart. The `protect` middleware has already checked the token,
// so req.user.id is the user — a user can only ever see or change their own cart.
const { modelGetCart, modelFoodIsAvailable, modelAddToCart, modelSetQuantity, modelRemoveFromCart } = require('../models/Cart');

const MAX_QUANTITY = 10000; // plates per item; stops typos like 1000000

// Both add and remove reply with the whole cart, so the frontend can just replace what it has.
const sendCart = async (res, userId, status = 200, message = 'Cart') => {
    const items = await modelGetCart(userId);
    return res.status(status).json({ message, items, count: items.length });
};

const parseFoodId = (value) => {
    const id = Number(value);
    return Number.isInteger(id) && id > 0 ? id : null;
};

// GET /api/cart
const getCart = async (req, res) => {
    try {
        return await sendCart(res, req.user.id);
    } catch (error) {
        console.error('getCart error:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

// POST /api/cart/items   body: { "foodId": 8 }
const addToCart = async (req, res) => {
    const foodId = parseFoodId(req.body?.foodId);
    if (!foodId) {
        return res.status(400).json({ message: 'foodId must be a positive whole number' });
    }

    try {
        if (!(await modelFoodIsAvailable(foodId))) {
            return res.status(404).json({ message: 'That item is not available' });
        }
        await modelAddToCart(req.user.id, foodId);
        return await sendCart(res, req.user.id, 201, 'Added to cart');
    } catch (error) {
        // the token belongs to a user that no longer exists
        if (error.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(401).json({ message: 'Session expired, please log in again' });
        }
        console.error('addToCart error:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

// PATCH /api/cart/items/:foodId   body: { "quantity": 150 }
const updateQuantity = async (req, res) => {
    const foodId = parseFoodId(req.params.foodId);
    const quantity = Number(req.body?.quantity);
    if (!foodId) {
        return res.status(400).json({ message: 'foodId must be a positive whole number' });
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
        return res.status(400).json({ message: `Quantity must be a whole number from 1 to ${MAX_QUANTITY}` });
    }

    try {
        if (!(await modelSetQuantity(req.user.id, foodId, quantity))) {
            return res.status(404).json({ message: 'That item is not in your cart' });
        }
        return await sendCart(res, req.user.id, 200, 'Quantity updated');
    } catch (error) {
        console.error('updateQuantity error:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

// DELETE /api/cart/items/:foodId
const removeFromCart = async (req, res) => {
    const foodId = parseFoodId(req.params.foodId);
    if (!foodId) {
        return res.status(400).json({ message: 'foodId must be a positive whole number' });
    }

    try {
        // removing something that isn't in the cart is fine: the end result is the same
        await modelRemoveFromCart(req.user.id, foodId);
        return await sendCart(res, req.user.id, 200, 'Removed from cart');
    } catch (error) {
        console.error('removeFromCart error:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

module.exports = { getCart, addToCart, updateQuantity, removeFromCart };
