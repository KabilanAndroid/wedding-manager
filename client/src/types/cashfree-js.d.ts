// Types for @cashfreepayments/cashfree-js (the package ships none).
// Only the parts this app uses. Shapes follow Cashfree's "Web checkout" docs; the
// result fields are optional on purpose, because our code never trusts them anyway:
// after the popup closes, the SERVER asks Cashfree whether the order was really paid.
declare module '@cashfreepayments/cashfree-js' {
  export interface CashfreeCheckoutOptions {
    /** from our server: POST /api/payments/create-order -> paymentSessionId */
    paymentSessionId: string;
    /** '_modal' = popup over our page; '_self' / '_blank' = go to Cashfree's page */
    redirectTarget?: '_modal' | '_self' | '_blank' | HTMLElement;
  }

  export interface CashfreeCheckoutResult {
    error?: { message?: string; code?: string; type?: string };
    redirect?: boolean;
    paymentDetails?: { paymentMessage?: string };
  }

  export interface Cashfree {
    checkout(options: CashfreeCheckoutOptions): Promise<CashfreeCheckoutResult>;
  }

  /** Loads https://sdk.cashfree.com/js/v3/cashfree.js once; resolves to null outside a browser. */
  export function load(options: { mode: 'sandbox' | 'production' }): Promise<Cashfree | null>;
}
