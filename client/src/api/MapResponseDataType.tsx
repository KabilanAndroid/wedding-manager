// Maps each endpoint key to its request and response types.
// The key used here must match the key in ApiEndpoints (ApiTypes.tsx);
// useGet / usePost read these maps to infer types from the key alone.

import type {
  AdminLoginRequest,
  CreateGuestRequest,
  GetGuestsParams,
  LoginRequest,
  RegisterRequest,
} from './RequestDataType';
import type {
  AdminLoginResponse,
  AuthResponse,
  CartResponse,
  CreatePaymentOrderResponse,
  GetAdminFoodsResponse,
  GetGuestsResponse,
  Guest,
  PlaceOrderResponse,
  TestResponse,
  UserListItem,
  VerifyPaymentRequest,
  VerifyPaymentResponse,
} from './ResponseDataType';

/** GET endpoints: query params + response. */
export interface GetApiMap {
  test: { params: void; response: TestResponse };
  getGuests: { params: GetGuestsParams; response: GetGuestsResponse };
  getAdminUsers: { params: void; response: UserListItem[] };
  getFoods: { params: { page?: number; limit?: number }; response: GetAdminFoodsResponse };
  getAdminFoods: { params: { page?: number; limit?: number }; response: GetAdminFoodsResponse };
  getCart: { params: void; response: CartResponse };
}

/** POST endpoints: request body + response. */
export interface PostApiMap {
  login: { request: LoginRequest; response: AuthResponse };
  register: { request: RegisterRequest; response: AuthResponse };
  createGuest: { request: CreateGuestRequest; response: Guest };
  adminLogin: { request: AdminLoginRequest; response: AdminLoginResponse };
  addToCart: { request: { foodId: number }; response: CartResponse };
  placeOrder: { request: void; response: PlaceOrderResponse };
  createPaymentOrder: { request: void; response: CreatePaymentOrderResponse };
  verifyPayment: { request: VerifyPaymentRequest; response: VerifyPaymentResponse };
}

export type GetApiKey = keyof GetApiMap;
export type PostApiKey = keyof PostApiMap;

export type GetParams<K extends GetApiKey> = GetApiMap[K]['params'];
export type GetResponse<K extends GetApiKey> = GetApiMap[K]['response'];
export type PostRequest<K extends PostApiKey> = PostApiMap[K]['request'];
export type PostResponse<K extends PostApiKey> = PostApiMap[K]['response'];
