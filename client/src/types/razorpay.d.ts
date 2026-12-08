// Types for Razorpay Checkout (https://checkout.razorpay.com/v1/checkout.js).
// The script adds `window.Razorpay`; TypeScript doesn't know about it until we declare it here.
// Only the parts this app uses.

/** What the `handler` receives after a SUCCESSFUL payment. The server checks these. */
interface RazorpaySuccessResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

/** What `payment.failed` receives (the popup stays open so the customer can retry). */
interface RazorpayFailedResponse {
  error: { code: string; description: string; reason?: string; source?: string; step?: string };
}

interface RazorpayOptions {
  /** public key id (rzp_test_... / rzp_live_...), from our server */
  key: string;
  /** in paise */
  amount: number;
  currency: string;
  /** Razorpay's order id from our server (ties the payment to our order) */
  order_id: string;
  name: string;
  description?: string;
  prefill?: { name?: string; email?: string; contact?: string };
  theme?: { color?: string };
  handler: (response: RazorpaySuccessResponse) => void;
  modal?: { ondismiss?: () => void };
}

interface RazorpayInstance {
  open(): void;
  on(event: 'payment.failed', callback: (response: RazorpayFailedResponse) => void): void;
}

interface Window {
  Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
}
