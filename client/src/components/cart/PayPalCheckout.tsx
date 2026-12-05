import { useState } from 'react';
import { PayPalButtons, PayPalScriptProvider } from '@paypal/react-paypal-js';
import { api, toApiError } from '../../api/API';
import { ApiEndpoints } from '../../api/ApiTypes';
import type { CapturePaymentResponse, CreatePaymentOrderResponse, PlacedOrder } from '../../api/ResponseDataType';
import { useAuth } from '../../context/AuthContext';

// Public Client ID (client/.env). The Secret is ONLY in server/.env, never here:
// everything in a VITE_ variable ends up in the browser for anyone to read.
const PAYPAL_CLIENT_ID = import.meta.env.VITE_PAYPAL_CLIENT_ID as string | undefined;

type Notice = { kind: 'error' | 'info'; text: string } | null;

/**
 * The PayPal button for the cart.
 *
 * The flow (numbers match the diagram from the lessons):
 *  1. Customer clicks the PayPal button
 *     -> createOrder(): ask OUR server to start a payment. The server works out the amount
 *        from the cart in the database and returns PayPal's order id.
 *  5. PayPal's popup opens with that id; the customer logs in (sandbox buyer) and approves.
 *  6. onApprove(): PayPal tells us "approved" + the order id.
 *     -> we ask OUR server to CAPTURE it (step 6 route). Only the server's answer counts:
 *        "approved" in the browser proves nothing, the capture is where money really moves.
 */
export function PayPalCheckout({ onPaid }: { onPaid: (order: PlacedOrder) => void }) {
  const { token } = useAuth();
  const [notice, setNotice] = useState<Notice>(null);
  // what PayPal will charge, shown once our server has worked it out
  const [charge, setCharge] = useState<{ amount: string; currency: string } | null>(null);

  if (!PAYPAL_CLIENT_ID) {
    return (
      <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
        PayPal is not set up. Add VITE_PAYPAL_CLIENT_ID to client/.env and restart Vite.
      </p>
    );
  }

  const auth = { headers: { Authorization: `Bearer ${token}` } };

  //=======================Step 1: start the payment on OUR server===========================//
  // Must return PayPal's order id. No amount is sent from here: the server decides it.
  async function createOrder(): Promise<string> {
    setNotice(null);
    try {
      // body {} not null: express.json() only accepts objects/arrays and rejects a bare `null`
      const res = await api.post<CreatePaymentOrderResponse>(ApiEndpoints.createPaymentOrder, {}, auth);
      setCharge({ amount: res.data.amount, currency: res.data.currency });
      return res.data.paypalOrderId;
    } catch (err) {
      // show OUR server's reason (e.g. "Your cart is empty"); PayPal then calls onError
      setNotice({ kind: 'error', text: toApiError(err).message });
      throw err;
    }
  }

  //=======================Step 6: the buyer approved -> ask OUR server to capture===========================//
  async function onApprove(data: { orderID: string }): Promise<void> {
    try {
      const res = await api.post<CapturePaymentResponse>(
        ApiEndpoints.capturePayment,
        { paypalOrderId: data.orderID },
        auth,
      );
      onPaid(res.data.order);
    } catch (err) {
      setNotice({ kind: 'error', text: `Payment could not be completed. ${toApiError(err).message}` });
    }
  }

  return (
    <div>
      {/* Loads PayPal's script (https://www.paypal.com/sdk/js) once, then renders the buttons.
          currency + intent must match what the server sends when it creates the PayPal order. */}
      <PayPalScriptProvider options={{ clientId: PAYPAL_CLIENT_ID, currency: 'USD', intent: 'capture' }}>
        <PayPalButtons
          style={{ layout: 'vertical', shape: 'rect', label: 'pay' }}
          createOrder={createOrder}
          onApprove={onApprove}
          onCancel={() => setNotice({ kind: 'info', text: 'Payment cancelled. Your cart is unchanged.' })}
          // keep our own message if createOrder already set one
          onError={() =>
            setNotice((prev) => prev ?? { kind: 'error', text: 'PayPal could not start the payment. Please try again.' })
          }
        />
      </PayPalScriptProvider>

      {charge && (
        <p className="mt-2 text-center text-[11px] text-muted">
          PayPal charges {charge.currency} {charge.amount} (sandbox test money).
        </p>
      )}
      {notice && (
        <p
          role={notice.kind === 'error' ? 'alert' : 'status'}
          className={`mt-2 rounded-lg px-3 py-2 text-xs ${
            notice.kind === 'error' ? 'bg-red-50 text-red-700' : 'bg-gold-50 text-marigold-700'
          }`}
        >
          {notice.text}
        </p>
      )}
    </div>
  );
}
