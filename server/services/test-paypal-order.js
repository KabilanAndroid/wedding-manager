const { createPayPalOrder } = require("./paypal");

async function run() {
  try {
    const id = await createPayPalOrder('10.00', 'USD', 'test-1');
    console.log("PayPal order id:", id);
  } catch (err) {
    console.error("Error:", err.message);
    process.exitCode = 1;
  }
}

run();