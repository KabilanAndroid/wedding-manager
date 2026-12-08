import { useState } from 'react';
import { api, toApiError } from '../../api/API';
import { ApiEndpoints } from '../../api/ApiTypes';
import type {
  CreatePaymentOrderResponse,
  PlacedOrder,
  VerifyPaymentRequest,
  VerifyPaymentResponse,
} from '../../api/ResponseDataType';
import { useAuth } from '../../context/AuthContext';
import { formatRupees } from '../../utils/format';

const CHECKOUT_SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';

// Load Razorpay's script once, the first time someone clicks Pay (not on every page load).
let scriptPromise: Promise<void> | null = null;
function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = CHECKOUT_SCRIPT;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = null; // allow a retry on the next click
      reject(new Error('Could not load Razorpay. Check your internet connection.'));
    };
    document.body.appendChild(script);
  });
  return scriptPromise;
}

type Notice = { kind: 'error' | 'info'; text: string } | null;
type Phase = 'idle' | 'starting' | 'paying' | 'verifying';

const BUTTON_TEXT: Record<Phase, string> = {
  idle: '',
  starting: 'Starting payment…',
  paying: 'Complete the payment in the popup…',
  verifying: 'Confirming payment…',
};

/**
 * "Pay" button for the cart, using Razorpay Checkout.
 *
 *  1. click    -> OUR server: POST /api/payments/create-order
 *                 (amount worked out from the cart in the DB; returns our orderId,
 *                  Razorpay's order id, the amount in paise and the PUBLIC key id)
 *  2. popup    -> new window.Razorpay({...}).open(); the customer pays (UPI/card/netbanking).
 *                 open() does NOT wait: the result arrives in callbacks.
 *  3. handler  -> OUR server: POST /api/payments/verify with Razorpay's 3 values
 *                 (the server checks the HMAC signature; the browser alone proves nothing)
 */
export function RazorpayCheckout({ total, onPaid }: { total: number; onPaid: (order: PlacedOrder) => void }) {
  const { token } = useAuth();
  const [phase, setPhase] = useState<Phase>('idle');
  const [notice, setNotice] = useState<Notice>(null);

  async function verify(orderId: number, paid: RazorpaySuccessResponse) {
    setPhase('verifying');
    try {
      const body: VerifyPaymentRequest = { orderId, ...paid };
      const res = await api.post<VerifyPaymentResponse>(ApiEndpoints.verifyPayment, body, {
        headers: { Authorization: `Bearer ${token}` },
      });
      onPaid(res.data.order);
    } catch (err) {
      // the handler runs long after pay() finished, so it needs its own try/catch
      setNotice({ kind: 'error', text: toApiError(err).message });
    } finally {
      setPhase('idle');
    }
  }

  async function pay() {
    setNotice(null);
    setPhase('starting');

    //=======================1. start the payment on OUR server===========================//
    let started: CreatePaymentOrderResponse;
    try {
      // body {} not null: express.json() rejects a bare `null`
      const res = await api.post<CreatePaymentOrderResponse>(ApiEndpoints.createPaymentOrder, {}, {
        headers: { Authorization: `Bearer ${token}` },
      });
      started = res.data;
      await loadRazorpay();
      if (!window.Razorpay) throw new Error('Could not load Razorpay');
    } catch (err) {
      setNotice({ kind: 'error', text: toApiError(err).message });
      setPhase('idle');
      return;
    }

    //=======================2. open Razorpay's popup===========================//
    const rzp = new window.Razorpay({
      key: started.keyId,
      amount: started.amount, // paise, from our server
      currency: started.currency,
      order_id: started.razorpayOrderId,
      name: 'Kalyana Manager',
      description: `Order #${started.orderId}`,
      prefill: started.prefill,
      theme: { color: '#3d0f19' }, // maroon-900
      //=======================3. paid -> let OUR server check it===========================//
      // handler: (paid) => void verify(started.orderId, paid),
      // TEST: pretend the customer closed the tab, so verify never runs
      // handler: (paid) => void verify(started.orderId, paid),
      handler: () => console.log('TEST: verify skipped'),
      modal: {
        // closed without paying: the order stays unpaid, the cart is untouched
        ondismiss: () => {
          setPhase('idle');
          setNotice({ kind: 'info', text: 'Payment not completed. Your cart is unchanged.' });
        },
      },
    });
    // a failed attempt; the popup stays open so the customer can try another method
    rzp.on('payment.failed', (failed) => {
      setNotice({ kind: 'error', text: failed.error.description || 'Payment failed' });
    });
    setPhase('paying');
    rzp.open();
  }

  const busy = phase !== 'idle';

  return (
    <div>
      <button
        type="button"
        onClick={pay}
        disabled={busy}
        className="w-full cursor-pointer rounded-lg bg-maroon-900 px-4 py-2.5 text-sm font-bold text-white transition hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
      >
        {busy ? BUTTON_TEXT[phase] : `Pay ${formatRupees(total)}`}
      </button>
      <p className="mt-2 text-center text-[11px] text-muted">UPI, cards & net banking via Razorpay</p>

      {notice && (
        <p
          role={notice.kind === 'error' ? 'alert' : 'status'}
          className={`mt-2 rounded-lg px-3 py-2 text-xs ${notice.kind === 'error' ? 'bg-red-50 text-red-700' : 'bg-gold-50 text-marigold-700'
            }`}
        >
          {notice.text}
        </p>
      )}
    </div>
  );
}
