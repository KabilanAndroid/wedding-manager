// Quick check that the PayPal sandbox keys in server/.env work.
// Run from the server folder:  node --env-file=.env services/test-paypal-token.js
const { getPayPalAccessToken } = require("./paypal"); // same folder as this file

async function run() {
  try {
    const token = await getPayPalAccessToken();
    console.log("Access token prefix:", token.slice(0, 10)); // never print the whole token
  } catch (err) {
    console.error("Error:", err.message);
    process.exitCode = 1;
  }
}

run();
