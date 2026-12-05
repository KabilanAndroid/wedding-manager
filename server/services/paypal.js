async function getPayPalAccessToken(){
    const clientId = process.env.PAYPAL_CLIENT_ID;
    const clientSecret = process.env.PAYPAL_CLIENT_SECRET;
    const apiUrl = process.env.PAYPAL_API_URL || 'https://api-m.sandbox.paypal.com';

    if (!clientId || !clientSecret || !apiUrl) {
    throw new Error(
      "Missing PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, or PAYPAL_API_URL environment variables"
    );
  }
  // only build the auth header once we know both values exist
  const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const response = await fetch(`${apiUrl}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  const data = await response.json();

  // Wrong keys etc.: PayPal replies e.g. 401 { error: 'invalid_client', error_description: '...' }
  // and there is no access_token, so stop here with PayPal's real reason.
  if (!response.ok) {
    throw new Error(
      `PayPal token request failed (${response.status}): ${data.error_description || data.error || 'unknown error'}`
    );
  }
  return data.access_token;
}

async function createPayPalOrder(amount, currency, referenceId) {
  const apiUrl = process.env.PAYPAL_API_URL || 'https://api-m.sandbox.paypal.com';
  const token = await getPayPalAccessToken();                   // hint: you already wrote a function for this

  const response = await fetch(`${apiUrl}/v2/checkout/orders`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,        // Basic was for the token; what's used WITH a token?
      'Content-Type': 'application/json',  // this time we send JSON, not form data
    },
    body: JSON.stringify({
      intent: 'CAPTURE',
      purchase_units: [{
        reference_id: referenceId,
        amount: { currency_code: currency, value: amount },
      }],
    }),
  });
  const data = await response.json();

  if (!response.ok) {
    // PayPal errors look like: { name, message, details: [{ description }] }
    throw new Error(
  `PayPal create order failed (${response.status}): ${data.details?.[0]?.description || data.message || 'unknown error'}`
);
  }
  return data.id;                           // the frontend needs PayPal's order id 
}

module.exports = { getPayPalAccessToken, createPayPalOrder };