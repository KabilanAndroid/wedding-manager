-- Switch from Cashfree to Razorpay: new payment attempts default to provider 'razorpay'.
-- Old Cashfree/PayPal rows keep their provider value as history.
ALTER TABLE orders_payment ALTER COLUMN provider SET DEFAULT 'razorpay';
