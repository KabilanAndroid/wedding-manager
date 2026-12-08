// server/services/razorpay.js
// The ONLY file that talks to Razorpay and knows its keys (server/.env).
// Test keys (rzp_test_...) = test mode, no real money. Live keys (rzp_live_...) = real money.
const crypto = require('crypto');

const BASE_URL = 'https://api.razorpay.com/v1';

function getKeys() {
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
        throw new Error('Razorpay: missing RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET in server/.env');
    }
    return { keyId, keySecret };
}

/**
 * Register an order with Razorpay (no money moves yet).
 * Razorpay creates the order id itself ('order_N8x...'); OUR order id goes in `receipt`.
 *
 * @param {object} p
 * @param {number} p.amountPaise whole paise, e.g. 90000 = ₹900 (Razorpay counts in paise)
 * @param {string} p.receipt     our reference, max 40 characters, e.g. 'order_42'
 * @param {object} [p.notes]     extra info shown in the Razorpay dashboard
 */
async function createRazorpayOrder({ amountPaise, receipt, notes }) {
    const { keyId, keySecret } = getKeys();

    // Razorpay uses HTTP Basic Auth: "key_id:key_secret" in base64
    // (same as axios' `auth: { username, password }` you used in pay-lab)
    const basic = Buffer.from(`${keyId}:${keySecret}`).toString('base64');

    const response = await fetch(`${BASE_URL}/orders`, {
        method: 'POST',
        headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: amountPaise, currency: 'INR', receipt, notes }),
    });
    const data = await response.json();

    // Razorpay errors look like: { error: { code, description, ... } }
    if (!response.ok) {
        throw new Error(`Razorpay POST /orders failed (${response.status}): ${data.error?.description || 'unknown error'}`);
    }
    return { razorpayOrderId: data.id, amountPaise: data.amount, currency: data.currency };
}

/**
 * The proof of payment. After a successful payment the checkout popup gives the browser
 * razorpay_order_id + razorpay_payment_id + razorpay_signature, where
 *   signature = HMAC-SHA256(order_id + "|" + payment_id, KEY_SECRET) as hex.
 * Only Razorpay and this server know the secret, so a matching signature can't be faked.
 */
function isValidSignature({ razorpayOrderId, razorpayPaymentId, signature }) {
    const { keySecret } = getKeys();
    const expected = crypto
        .createHmac('sha256', keySecret)
        .update(`${razorpayOrderId}|${razorpayPaymentId}`)
        .digest('hex');

    // timingSafeEqual: compares in constant time, so an attacker can't guess the
    // signature one character at a time by measuring how long the comparison takes
    const a = Buffer.from(expected);
    const b = Buffer.from(String(signature));
    return a.length === b.length && crypto.timingSafeEqual(a, b);
}

module.exports = { createRazorpayOrder, isValidSignature };
