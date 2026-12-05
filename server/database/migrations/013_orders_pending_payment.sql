-- Orders created at "Pay" that aren't paid yet
-- MODIFY replaces the whole column definition, so ALL allowed values are listed
ALTER TABLE orders
  MODIFY COLUMN status ENUM('pending_payment', 'placed', 'confirmed', 'cancelled') NOT NULL DEFAULT 'placed';
  