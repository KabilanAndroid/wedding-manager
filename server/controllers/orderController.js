// server/controllers/orderController.js
// Orders for the logged-in customer (req.user.id comes from the `protect` middleware)
const { modelPlaceOrder } = require('../models/Order');

// POST /api/orders   (no body: the order is built from the user's cart on the server,
// so prices can't be changed by editing the request in the browser)
const placeOrder = async (req, res) => {
    try {
        const order = await modelPlaceOrder(req.user.id);
        if (!order) {
            return res.status(400).json({ message: 'Your cart is empty' });
        }
        return res.status(201).json({ message: 'Order placed', order });
    } catch (error) {
        if (error.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(401).json({ message: 'Session expired, please log in again' });
        }
        console.error('placeOrder error:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

module.exports = { placeOrder };
