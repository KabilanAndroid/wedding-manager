-- One row per payment ATTEMPT for an order (a failed try + a successful retry = 2 rows).
-- (one statement per file: the migration runner sends each file as a single query)
CREATE TABLE IF NOT EXISTS orders_payment (
  id                 INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id           INT UNSIGNED   NOT NULL,
  provider           VARCHAR(20)    NOT NULL DEFAULT 'paypal',
  -- PayPal gives two ids at two different times:
  paypal_order_id    VARCHAR(64)    NOT NULL,          -- known when we create the PayPal order (step 4)
  paypal_capture_id  VARCHAR(64)    NULL,              -- only exists after the money moves (step 6)
  payment_status     ENUM('pending', 'completed', 'failed') NOT NULL DEFAULT 'pending',
  amount             DECIMAL(12, 2) NOT NULL,          -- same size as orders.total
  currency           CHAR(3)        NOT NULL,          -- e.g. 'USD' in the PayPal sandbox
  paid_at            DATETIME       NULL,              -- set when payment_status becomes 'completed'
  created_at         DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at         DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  -- one row per PayPal order, so "capture PayPal order X" always finds exactly one payment
  UNIQUE KEY uq_orders_payment_paypal_order (paypal_order_id),
  -- no ON DELETE CASCADE: payments are money records, so MySQL blocks deleting an order that has them
  CONSTRAINT fk_orders_payment_order FOREIGN KEY (order_id) REFERENCES orders(id)
);
