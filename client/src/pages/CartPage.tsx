import { useState } from 'react';
import type { KeyboardEvent } from 'react';
import { CircleCheck, ImageOff, Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import type { PlacedOrder } from '../api/ResponseDataType';
import { Link } from '../components/common/Link';
import { useAuth } from '../context/AuthContext';
import { useAuthModal } from '../context/AuthModalContext';
import { MAX_QUANTITY, cardIdForFood, useCart } from '../context/CartContext';
import { formatRupees } from '../utils/format';

/** /cart — the logged-in user's saved cart: change plates, remove items, check out. */
export function CartPage() {
  const { user } = useAuth();
  const authModal = useAuthModal();
  const cart = useCart();
  // set after a successful checkout, to show the confirmation instead of the cart
  const [placedOrder, setPlacedOrder] = useState<PlacedOrder | null>(null);

  // what's still in the cart (an item being removed disappears straight away)
  const lines = cart.lines.filter((line) => cart.has(cardIdForFood(line.foodId)));
  const subtotal = lines.reduce((sum, l) => sum + Number(l.price) * l.quantity, 0);
  const plates = lines.reduce((sum, l) => sum + l.quantity, 0);

  async function handleCheckout() {
    const order = await cart.checkout();
    if (order) setPlacedOrder(order);
  }

  //=======================Order placed===========================//
  if (placedOrder) {
    return (
      <main className="container-page py-10">
        <div className="mx-auto max-w-lg rounded-2xl border border-line bg-white p-8 text-center">
          <CircleCheck size={44} className="mx-auto mb-3 text-green-700" aria-hidden="true" />
          <h1 className="mb-1 text-2xl font-medium text-maroon-900">Order placed</h1>
          <p className="mb-5 text-sm text-muted">
            Order #{placedOrder.id} · {placedOrder.items.length} {placedOrder.items.length === 1 ? 'item' : 'items'} ·{' '}
            <strong className="text-ink">{formatRupees(placedOrder.total)}</strong>
          </p>
          <ul className="mb-6 divide-y divide-line rounded-lg border border-line text-left text-sm">
            {placedOrder.items.map((item) => (
              <li key={item.foodId} className="flex justify-between gap-3 px-3 py-2">
                <span>
                  {item.name} <span className="text-muted">× {item.quantity}</span>
                </span>
                <span className="tabular-nums">{formatRupees(Number(item.price) * item.quantity)}</span>
              </li>
            ))}
          </ul>
          <Link
            to="serviceCategory"
            params={{ category: 'food' }}
            className="rounded-lg bg-maroon-900 px-4 py-2 text-xs font-bold text-white hover:opacity-90"
          >
            Continue browsing
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="container-page py-10">
      <h1 className="mb-6 flex items-center gap-2 text-2xl font-medium tracking-tight text-maroon-900">
        <ShoppingCart size={22} aria-hidden="true" />
        Your cart {user && lines.length > 0 && <span className="text-muted">({lines.length})</span>}
      </h1>

      {!user ? (
        <div className="rounded-2xl border border-dashed border-line bg-white px-6 py-12 text-center">
          <p className="mb-4 text-sm text-muted">Log in to see the items you saved to your cart.</p>
          <button
            type="button"
            onClick={() => authModal.open('login')}
            className="cursor-pointer rounded-lg bg-maroon-900 px-4 py-2 text-xs font-bold text-white hover:opacity-90"
          >
            Log in
          </button>
        </div>
      ) : cart.loading ? (
        <p className="text-sm text-muted">Loading your cart…</p>
      ) : lines.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-white px-6 py-12 text-center">
          <p className="mb-4 text-sm text-muted">Your cart is empty.</p>
          <Link
            to="serviceCategory"
            params={{ category: 'food' }}
            className="rounded-lg bg-maroon-900 px-4 py-2 text-xs font-bold text-white hover:opacity-90"
          >
            Browse food
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px] lg:items-start">
          <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
            {lines.map((line) => {
              const id = cardIdForFood(line.foodId);
              const price = Number(line.price);
              return (
                <li key={line.foodId} className="flex flex-wrap items-center gap-4 p-4">
                  {line.image ? (
                    <img src={line.image} alt="" className="size-16 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <div className="grid size-16 shrink-0 place-items-center rounded-lg bg-cream text-muted">
                      <ImageOff size={18} aria-hidden="true" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1 basis-40">
                    <p className="truncate font-semibold text-ink">{line.name}</p>
                    <p className="text-xs text-muted">
                      {line.itemType === 'combo' ? 'Combo' : 'Single item'} · {line.dietaryType}
                    </p>
                    <p className="mt-1 text-xs text-muted">{formatRupees(price)} per plate</p>
                  </div>

                  <div className="flex items-center gap-4">
                    <QuantityStepper
                      // key: when the saved quantity changes, start the input fresh from it
                      key={line.quantity}
                      name={line.name}
                      quantity={line.quantity}
                      onChange={(q) => cart.setQuantity(id, q)}
                    />
                    <p className="w-24 text-right text-sm font-bold text-ink tabular-nums">
                      {formatRupees(price * line.quantity)}
                    </p>
                    <button
                      type="button"
                      onClick={() => cart.remove(id)}
                      disabled={cart.isPending(id)}
                      aria-label={`Remove ${line.name} from cart`}
                      title="Remove"
                      className="grid size-8 cursor-pointer place-items-center rounded-lg border border-line text-red-700 transition hover:bg-red-50 disabled:cursor-wait disabled:opacity-60"
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          <aside className="rounded-2xl border border-line bg-white p-5 lg:sticky lg:top-4">
            <h2 className="mb-3 text-sm font-semibold text-ink">Summary</h2>
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Items</dt>
                <dd>{lines.length}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Total plates</dt>
                <dd className="tabular-nums">{plates.toLocaleString('en-IN')}</dd>
              </div>
              <div className="flex justify-between border-t border-line pt-2 text-base">
                <dt className="font-semibold text-ink">Total</dt>
                <dd className="font-bold text-ink tabular-nums">{formatRupees(subtotal)}</dd>
              </div>
            </dl>
            <button
              type="button"
              onClick={handleCheckout}
              disabled={cart.checkingOut}
              className="mt-5 w-full cursor-pointer rounded-lg bg-maroon-900 px-4 py-2.5 text-sm font-bold text-white transition hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
            >
              {cart.checkingOut ? 'Placing order…' : 'Checkout'}
            </button>
            <p className="mt-2 text-center text-[11px] text-muted">No payment now. We'll confirm your order.</p>
          </aside>
        </div>
      )}
    </main>
  );
}

/**
 * [-] [ 150 ] [+]
 * The buttons change the quantity by 1. The box also lets you type a number
 * (handy for 500 plates); it is saved when you press Enter or leave the box.
 */
function QuantityStepper({ name, quantity, onChange }: { name: string; quantity: number; onChange: (q: number) => void }) {
  const [draft, setDraft] = useState(String(quantity));

  function commit() {
    const n = Number(draft);
    if (Number.isInteger(n) && n >= 1 && n <= MAX_QUANTITY && n !== quantity) onChange(n);
    else setDraft(String(quantity)); // invalid or unchanged: put the real value back
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') e.currentTarget.blur(); // blur runs commit()
  }

  const button =
    'grid size-8 cursor-pointer place-items-center text-maroon-900 transition hover:bg-gold-50 disabled:cursor-not-allowed disabled:opacity-40';

  return (
    <div className="flex items-center overflow-hidden rounded-lg border border-line">
      <button
        type="button"
        onClick={() => onChange(quantity - 1)}
        disabled={quantity <= 1}
        aria-label={`One less plate of ${name}`}
        className={button}
      >
        <Minus size={14} aria-hidden="true" />
      </button>
      <input
        type="text"
        inputMode="numeric"
        value={draft}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, ''))}
        onBlur={commit}
        onKeyDown={handleKeyDown}
        aria-label={`Plates of ${name}`}
        className="h-8 w-14 border-x border-line text-center text-sm font-semibold text-ink tabular-nums focus:outline-none"
      />
      <button
        type="button"
        onClick={() => onChange(quantity + 1)}
        disabled={quantity >= MAX_QUANTITY}
        aria-label={`One more plate of ${name}`}
        className={button}
      >
        <Plus size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
