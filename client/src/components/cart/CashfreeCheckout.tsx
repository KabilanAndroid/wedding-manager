import { useState } from 'react';
import { load } from '@cashfreepayments/cashfree-js';
import { api, toApiError } from '../../api/API';
import { ApiEndpoints } from '../../api/ApiTypes';
import type { CreatePaymentOrderResponse, PlacedOrder, VerifyPaymentResponse } from '../../api/ResponseDataType';
import { useAuth } from '../../context/AuthContext';
import { formatRupees } from '../../utils/format';

// 'sandbox' with test keys, 'production' with live keys. No keys here: they stay in server/.env.
const CASHFREE_MODE = import.meta.env.VITE_CASHFREE_MODE === 'production' ? 'production' : 'sandbox';

type Notice = { kind: 'error' | 'info'; text: string } | null;
type Phase = 'idle' | 'starting' | 'paying' | 'verifying';

const BUTTON_TEXT: Record<Phase, string> = {
  idle: '',
  starting: 'Starting payment…',
  paying: 'Complete the payment in the popup…',
  verifying: 'Confirming payment…',
};

/**
 * "Pay" button for the cart, using Cashfree's checkout popup.
 *
 *  1. click   -> OUR server: POST /api/payments/create-order
 *                (server works out the amount from the cart in the DB, registers the order
 *                 with Cashfree, returns paymentSessionId + our orderId)
 *  2. popup   -> Cashfree's checkout opens with paymentSessionId; customer pays (UPI/card/...)
 *  3. closed  -> OUR server: POST /api/payments/verify { orderId }
 *                (server asks CASHFREE whether it's PAID. What the popup says is ignored:
 *                 the browser can be faked, Cashfree's answer to our server can't.)
 */
export function CashfreeCheckout({ total, onPaid }: { total: number; onPaid: (order: PlacedOrder) => void }) {
  const { token } = useAuth();
  const [phase, setPhase] = useState<Phase>('idle');
  const [notice, setNotice] = useState<Notice>(null);

  async function pay() {
    const auth = { headers: { Authorization: `Bearer ${token}` } };
    setNotice(null);

    //=======================1. start the payment on OUR server===========================//
    let started: CreatePaymentOrderResponse;
    try {
      setPhase('starting');
      // body {} not null: express.json() rejects a bare `null`
      const res = await api.post<CreatePaymentOrderResponse>(ApiEndpoints.createPaymentOrder, {}, auth);
      started = res.data;
    } catch (err) {
      setNotice({ kind: 'error', text: toApiError(err).message });
      setPhase('idle');
      return;
    }

    //=======================2. Cashfree's popup===========================//
    try {
      setPhase('paying');
      const cashfree = await load({ mode: CASHFREE_MODE });
      if (!cashfree) throw new Error('Could not load Cashfree');
      // resolves when the popup closes: paid, failed, or closed by the customer
      await cashfree.checkout({ paymentSessionId: started.paymentSessionId, redirectTarget: '_modal' });
    } catch {
      // e.g. the script was blocked; still verify below, the server has the real answer
    }

    //=======================3. ask OUR server whether it was really paid===========================//
    try {
      setPhase('verifying');
      const res = await api.post<VerifyPaymentResponse>(
        ApiEndpoints.verifyPayment,
        { orderId: started.orderId },
        auth,
      );
      onPaid(res.data.order);
    } catch (err) {
      const apiError = toApiError(err);
      // 409 = not paid (popup closed / payment failed / expired): a normal outcome, not a crash
      setNotice({ kind: apiError.status === 409 ? 'info' : 'error', text: apiError.message });
    } finally {
      setPhase('idle');
    }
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
      <p className="mt-2 text-center text-[11px] text-muted">
        UPI, cards & net banking via Cashfree{CASHFREE_MODE === 'sandbox' ? ' (test mode: no real money)' : ''}
      </p>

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
