import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import axios from 'axios';
import { X } from 'lucide-react';
import { api, toApiError } from '../../api/API';
import { ApiEndpoints } from '../../api/ApiTypes';
import type { CartItem, CartResponse, PlacedOrder, PlaceOrderResponse } from '../../api/ResponseDataType';
import { useAuth } from '../../context/AuthContext';
import { useAuthModal } from '../../context/AuthModalContext';
import { CartContext, MAX_QUANTITY, cardIdForFood, foodIdFromCardId } from '../../context/CartContext';

/**
 * The logged-in user's cart, saved on the server (/api/cart).
 *
 * How it works:
 * 1. When a user logs in (token changes), load their cart with GET /api/cart.
 * 2. Add / remove call POST /api/cart/items or DELETE /api/cart/items/:foodId.
 *    The server replies with the whole cart, and we just replace ours with it.
 * 3. While a request is on its way, the button already shows the new state ("pending"),
 *    so it feels instant. If the request fails, the pending state is dropped and the
 *    button goes back to what the server says.
 * 4. Logged out = empty cart; clicking Add opens the login popup.
 */
export function CartProvider({ children }: { children: ReactNode }) {
  const { token, signOut } = useAuth();
  const authModal = useAuthModal();

  // The cart is stored together with the token it belongs to. If the token changes
  // (logout, other user logs in) the old lines are ignored automatically.
  const [cart, setCart] = useState<{ token: string | null; lines: CartItem[] }>({ token: null, lines: [] });
  // card id -> what the user just asked for (true = in cart), until the server answers
  const [pending, setPending] = useState<ReadonlyMap<string, boolean>>(() => new Map());
  const [error, setError] = useState<string | null>(null);

  const lines = useMemo(() => (token && cart.token === token ? cart.lines : []), [token, cart]);
  const loading = Boolean(token) && cart.token !== token;

  // Session expired: log out and ask the user to log in again
  const handleUnauthorized = useCallback(() => {
    signOut();
    authModal.open('login');
  }, [signOut, authModal]);

  //=======================1. Load the cart after login===========================//
  useEffect(() => {
    if (!token) return undefined;
    const controller = new AbortController();
    api
      .get<CartResponse>(ApiEndpoints.getCart, {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      })
      .then((res) => setCart({ token, lines: res.data.items }))
      .catch((err) => {
        if (axios.isCancel(err)) return;
        const apiError = toApiError(err);
        if (apiError.status === 401) return handleUnauthorized();
        setCart({ token, lines: [] });
        setError(`Could not load your cart. ${apiError.message}`);
      });
    return () => controller.abort();
  }, [token, handleUnauthorized]);

  // hide the error message after a few seconds
  useEffect(() => {
    if (!error) return undefined;
    const timer = setTimeout(() => setError(null), 5000);
    return () => clearTimeout(timer);
  }, [error]);

  const serverIds = useMemo(() => new Set(lines.map((l) => cardIdForFood(l.foodId))), [lines]);

  const has = useCallback(
    (id: string) => (pending.has(id) ? Boolean(pending.get(id)) : serverIds.has(id)),
    [pending, serverIds],
  );

  //=======================2. Add or remove one item===========================//
  const send = useCallback(
    async (id: string, add: boolean) => {
      const foodId = foodIdFromCardId(id);
      if (foodId === null) return; // not a food card (sample data)
      if (!token) {
        authModal.open('login');
        return;
      }
      if (pending.has(id)) return; // ignore double clicks while saving

      setPending((prev) => new Map(prev).set(id, add));
      try {
        const config = { headers: { Authorization: `Bearer ${token}` } };
        const res = add
          ? await api.post<CartResponse>(ApiEndpoints.addToCart, { foodId }, config)
          : await api.delete<CartResponse>(`${ApiEndpoints.addToCart}/${foodId}`, config);
        setCart({ token, lines: res.data.items });
      } catch (err) {
        const apiError = toApiError(err);
        if (apiError.status === 401) handleUnauthorized();
        else setError(apiError.message);
      } finally {
        setPending((prev) => {
          const next = new Map(prev);
          next.delete(id);
          return next;
        });
      }
    },
    [token, pending, authModal, handleUnauthorized],
  );

  const toggle = useCallback((id: string) => send(id, !has(id)), [send, has]);
  const remove = useCallback((id: string) => send(id, false), [send]);

  //=======================3. Change quantity===========================//
  // foodId -> quantity the user picked, shown until the server confirms it
  const [qtyOverride, setQtyOverride] = useState<ReadonlyMap<number, number>>(() => new Map());
  // foodId -> number of the latest request. Fast clicks send several requests that can come
  // back in any order; only the answer to the newest one is used.
  const qtySeq = useRef(new Map<number, number>());

  const setQuantity = useCallback(
    async (id: string, quantity: number) => {
      const foodId = foodIdFromCardId(id);
      if (foodId === null || !token) return;
      const qty = Math.min(Math.max(Math.round(quantity), 1), MAX_QUANTITY);

      setQtyOverride((prev) => new Map(prev).set(foodId, qty));
      const seq = (qtySeq.current.get(foodId) ?? 0) + 1;
      qtySeq.current.set(foodId, seq);
      const isLatest = () => qtySeq.current.get(foodId) === seq;
      const clearOverride = () =>
        setQtyOverride((prev) => {
          const next = new Map(prev);
          next.delete(foodId);
          return next;
        });

      try {
        const res = await api.patch<CartResponse>(
          `${ApiEndpoints.addToCart}/${foodId}`,
          { quantity: qty },
          { headers: { Authorization: `Bearer ${token}` } },
        );
        if (!isLatest()) return; // a newer click is on its way; wait for that one
        // only take this item's line from the reply, so other in-flight changes aren't undone
        const updated = res.data.items.find((l) => l.foodId === foodId);
        setCart((prev) =>
          prev.token !== token
            ? prev
            : { token, lines: prev.lines.map((l) => (l.foodId === foodId && updated ? updated : l)) },
        );
        clearOverride();
      } catch (err) {
        if (!isLatest()) return;
        clearOverride(); // go back to the quantity the server has
        const apiError = toApiError(err);
        if (apiError.status === 401) handleUnauthorized();
        else setError(apiError.message);
      }
    },
    [token, handleUnauthorized],
  );

  //=======================4. Checkout: cart -> order===========================//
  const [checkingOut, setCheckingOut] = useState(false);

  const checkout = useCallback(async (): Promise<PlacedOrder | null> => {
    if (!token) {
      authModal.open('login');
      return null;
    }
    setCheckingOut(true);
    try {
      // no body: the server builds the order from the saved cart, so prices can't be faked
      // body {} not null: express.json() only accepts objects/arrays and rejects a bare `null`
      const res = await api.post<PlaceOrderResponse>(ApiEndpoints.placeOrder, {}, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setCart({ token, lines: [] }); // the server emptied the cart
      setQtyOverride(new Map());
      return res.data.order;
    } catch (err) {
      const apiError = toApiError(err);
      if (apiError.status === 401) handleUnauthorized();
      else setError(apiError.message);
      return null;
    } finally {
      setCheckingOut(false);
    }
  }, [token, authModal, handleUnauthorized]);

  //=======================5. Reload the cart from the server===========================//
  // Used after an online payment: the server removes the paid items from the cart, and this brings the page in line.
  const refresh = useCallback(async () => {
    if (!token) return;
    try {
      const res = await api.get<CartResponse>(ApiEndpoints.getCart, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setCart({ token, lines: res.data.items });
      setQtyOverride(new Map());
    } catch (err) {
      const apiError = toApiError(err);
      if (apiError.status === 401) handleUnauthorized();
      else setError(`Could not reload your cart. ${apiError.message}`);
    }
  }, [token, handleUnauthorized]);

  // cart lines with any not-yet-saved quantity applied
  const shownLines = useMemo(
    () => lines.map((l) => (qtyOverride.has(l.foodId) ? { ...l, quantity: qtyOverride.get(l.foodId)! } : l)),
    [lines, qtyOverride],
  );

  const value = useMemo(() => {
    const items = new Set([...serverIds].filter((id) => has(id)));
    pending.forEach((add, id) => add && items.add(id));
    return {
      items,
      lines: shownLines,
      count: items.size,
      loading,
      has,
      isPending: (id: string) => pending.has(id),
      canAdd: (id: string) => foodIdFromCardId(id) !== null,
      toggle: (id: string) => void toggle(id),
      remove: (id: string) => void remove(id),
      setQuantity: (id: string, quantity: number) => void setQuantity(id, quantity),
      checkout,
      checkingOut,
      refresh,
    };
  }, [serverIds, has, pending, shownLines, loading, toggle, remove, setQuantity, checkout, checkingOut, refresh]);

  return (
    <CartContext.Provider value={value}>
      {children}
      {error && (
        <div
          role="alert"
          className="fixed bottom-20 left-1/2 z-50 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-3 rounded-lg bg-maroon-900 px-4 py-2.5 text-xs text-white shadow-lg"
        >
          {error}
          <button type="button" onClick={() => setError(null)} aria-label="Dismiss" className="cursor-pointer opacity-80 hover:opacity-100">
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}
    </CartContext.Provider>
  );
}
