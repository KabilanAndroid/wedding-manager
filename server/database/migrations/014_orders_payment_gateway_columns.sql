-- Switch from PayPal to Cashfree: make the payment columns gateway-neutral.
--   paypal_order_id   -> gateway_order_id    (the order id we registered with the gateway)
--   paypal_capture_id -> gateway_payment_id  (the gateway's id for the successful payment)
-- Old PayPal rows stay as history (provider = 'paypal'); new rows default to 'cashfree'.
-- One ALTER TABLE with several parts = one statement (the migration runner needs that).
ALTER TABLE orders_payment
  RENAME COLUMN paypal_order_id TO gateway_order_id,
  RENAME COLUMN paypal_capture_id TO gateway_payment_id,
  RENAME INDEX uq_orders_payment_paypal_order TO uq_orders_payment_gateway_order,
  ALTER COLUMN provider SET DEFAULT 'cashfree';
