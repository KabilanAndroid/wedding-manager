// server/services/cashfree.js
// The ONLY file that talks to Cashfree and knows its keys (server/.env).
// Docs: Cashfree Payment Gateway "PG" API, version 2023-08-01.

// Test keys -> sandbox; set CASHFREE_ENV=production (with live keys) to take real money.
const BASE_URL = process.env.CASHFREE_ENV === 'production'
    ? 'https://api.cashfree.com/pg'
    : 'https://sandbox.cashfree.com/pg';
const API_VERSION = '2023-08-01'; // Cashfree requires this header on every call

/**
 * One helper for every Cashfree call, so auth headers and error handling live in one place.
 * Unlike PayPal there's no access-token step: every request sends the App ID + Secret Key
 * directly, as headers. That's safe ONLY because this runs on the server.
 */
async function cashfreeRequest(method, path, body) {
    const appId = process.env.CASHFREE_APP_ID;
    const secretKey = process.env.CASHFREE_SECRET_KEY;
    if (!appId || !secretKey) {
        throw new Error('Cashfree: missing CASHFREE_APP_ID or CASHFREE_SECRET_KEY in server/.env');
    }

    const response = await fetch(`${BASE_URL}${path}`, {
        method,
        headers: {
            'x-client-id': appId,
            'x-client-secret': secretKey,
            'x-api-version': API_VERSION,
            'Content-Type': 'application/json',
        },
        body: body ? JSON.stringify(body) : undefined,
    });
    const data = await response.json();

    // Cashfree errors look like: { message: '...', code: '...', type: '...' }
    if (!response.ok) {
        throw new Error(`Cashfree ${method} ${path} failed (${response.status}): ${data.message || data.code || 'unknown error'}`);
    }
    return data;
}

/**
 * Register an order with Cashfree (no money moves yet).
 * Returns payment_session_id: the frontend opens Cashfree's checkout with it.
 *
 * @param {object} p
 * @param {string} p.gatewayOrderId our unique id for Cashfree, e.g. 'order_42'
 * @param {number} p.amount         in RUPEES, e.g. 900 or 450.5 (Cashfree takes INR directly)
 * @param {{ id: number, name: string, email: string, phone: string }} p.customer
 */
async function createCashfreeOrder({ gatewayOrderId, amount, customer }) {
    const data = await cashfreeRequest('POST', '/orders', {
        order_id: gatewayOrderId,
        order_amount: amount,
        order_currency: 'INR',
        customer_details: {
            customer_id: `user_${customer.id}`, // letters, numbers, _ and - only
            customer_name: customer.name,
            customer_email: customer.email,
            customer_phone: customer.phone, // required by Cashfree: 10 digits
        },
    });
    return { cfOrderId: data.cf_order_id, paymentSessionId: data.payment_session_id, status: data.order_status };
}

/**
 * Ask Cashfree what happened to an order. THIS is the proof of payment:
 * the browser saying "paid" proves nothing; Cashfree saying order_status 'PAID' does.
 * order_status: 'ACTIVE' (not paid yet) | 'PAID' | 'EXPIRED' | 'TERMINATED'
 */
async function getCashfreeOrder(gatewayOrderId) {
    const data = await cashfreeRequest('GET', `/orders/${encodeURIComponent(gatewayOrderId)}`);
    return { status: data.order_status, amount: Number(data.order_amount), currency: data.order_currency };
}

/** The successful payment of an order (for its cf_payment_id, used for refunds), or null. */
async function getCashfreeSuccessfulPayment(gatewayOrderId) {
    const payments = await cashfreeRequest('GET', `/orders/${encodeURIComponent(gatewayOrderId)}/payments`);
    const success = Array.isArray(payments) ? payments.find((p) => p.payment_status === 'SUCCESS') : null;
    return success ? { cfPaymentId: String(success.cf_payment_id), amount: Number(success.payment_amount) } : null;
}

module.exports = { createCashfreeOrder, getCashfreeOrder, getCashfreeSuccessfulPayment };
