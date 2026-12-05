import { createContext, useContext } from 'react';
import type { CartItem, PlacedOrder } from '../api/ResponseDataType';

/** Same limit as the server (cartController.js). */
export const MAX_QUANTITY = 10000;

export interface CartContextValue {
  /** Card ids in the cart, e.g. 'food-8' (the same ids ServiceCard uses). */
  items: ReadonlySet<string>;
  /** Full cart lines from the server, for the cart page. */
  lines: CartItem[];
  count: number;
  /** True while the cart is first loading after login. */
  loading: boolean;
  has: (id: string) => boolean;
  /** True while an add / remove for this card id is on its way to the server. */
  isPending: (id: string) => boolean;
  /** Only food can be added for now; other categories are still sample data. */
  canAdd: (id: string) => boolean;
  /** Add if missing, remove if present. Opens the login popup when signed out. */
  toggle: (id: string) => void;
  remove: (id: string) => void;
  /** Set plates for one item (1 to MAX_QUANTITY). Shown straight away, saved in the background. */
  setQuantity: (id: string, quantity: number) => void;
  /** Turn the cart into an order. Resolves with the order, or null if it failed (error is shown). */
  checkout: () => Promise<PlacedOrder | null>;
  checkingOut: boolean;
  /** Reload the cart from the server (e.g. after an online payment removed the paid items). */
  refresh: () => Promise<void>;
}

export const CartContext = createContext<CartContextValue | null>(null);

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
}

/** 'food-8' -> 8, anything else -> null */
export function foodIdFromCardId(id: string): number | null {
  const match = /^food-(\d+)$/.exec(id);
  return match ? Number(match[1]) : null;
}

export const cardIdForFood = (foodId: number) => `food-${foodId}`;
