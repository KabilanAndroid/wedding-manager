// Response shapes returned by the server.
// Add one interface per endpoint, then register it in MapResponseDataType.tsx.

export interface TestResponse {
  message: string;
}

/* ---------------------------------- Auth --------------------------------- */

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  phone: string;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

/* ---------------------------------- Admin -------------------------------- */

/** A staff account from the admins table (not a customer). */
export interface AdminProfile {
  id: number;
  name: string;
  email: string;
}

export interface AdminLoginResponse {
  token: string;
  admin: AdminProfile;
}

/** A customer row as shown in the admin panel. */
export interface UserListItem extends AuthUser {
  /** ISO date string, or null if the user has never logged in. */
  last_login: string | null;
  created_at: string;
}

/* ---------------------------- Food & Catering ---------------------------- */

/** One food item as returned by GET /api/admin/foods. */
export interface FoodItem {
  id: number;
  categoryId: number | null;
  categoryName: string | null;
  name: string;
  /** 'combo' = meal / package, 'single' = one dish */
  itemType: 'single' | 'combo';
  description: string | null;
  /** MySQL DECIMAL arrives as a string, e.g. "450.00" */
  price: string | number;
  dietaryType: 'Vegetarian' | 'Non-Vegetarian';
  /** Cloudinary URL, or null if no image was uploaded */
  image: string | null;
  status: 'active' | 'inactive';
}

export interface GetAdminFoodsResponse {
  message: string;
  foods: FoodItem[];
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
}

/* ---------------------------------- Cart --------------------------------- */

/** One line in the logged-in user's cart (GET/POST/DELETE /api/cart...). */
export interface CartItem {
  foodId: number;
  name: string;
  itemType: FoodItem['itemType'];
  dietaryType: FoodItem['dietaryType'];
  /** MySQL DECIMAL arrives as a string, e.g. "100.00" */
  price: string | number;
  image: string | null;
  quantity: number;
  addedAt: string;
}

/** Every cart endpoint replies with the whole cart. */
export interface CartResponse {
  message: string;
  items: CartItem[];
  count: number;
}

/* --------------------------------- Orders -------------------------------- */

/** POST /api/orders — the order made from the cart at checkout. */
export interface PlacedOrder {
  id: number;
  status: 'placed' | 'confirmed' | 'cancelled';
  total: number;
  items: Pick<CartItem, 'foodId' | 'name' | 'itemType' | 'dietaryType' | 'price' | 'quantity'>[];
}

export interface PlaceOrderResponse {
  message: string;
  order: PlacedOrder;
}

/* -------------------------------- Payments ------------------------------- */

/** POST /api/payments/create-order — a Razorpay payment was started for the cart. */
export interface CreatePaymentOrderResponse {
  message: string;
  /** our order id (status 'pending_payment'); sent back to /verify afterwards */
  orderId: number;
  /** Razorpay's id for the same order, e.g. 'order_N8x...'; the checkout popup is opened with it */
  razorpayOrderId: string;
  /** in PAISE, e.g. 90000 = ₹900 */
  amount: number;
  currency: 'INR';
  /** public Razorpay key id (rzp_test_...); the secret stays on the server */
  keyId: string;
  /** fills the checkout form in advance */
  prefill: { name: string; email: string; contact: string };
}

/** POST /api/payments/verify — what Razorpay's checkout gave us, plus our order id. */
export interface VerifyPaymentRequest {
  orderId: number;
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

/** POST /api/payments/verify — the server checked Razorpay's signature, and the order is paid. */
export interface VerifyPaymentResponse {
  message: string;
  order: PlacedOrder;
}

/* --------------------------------- Guests -------------------------------- */

export interface Guest {
  id: number;
  name: string;
  phone: string;
  email: string | null;
}

export type GetGuestsResponse = Guest[];
