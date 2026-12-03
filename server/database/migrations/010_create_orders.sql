-- Orders placed from the cart at checkout (no payment yet)
-- (one statement per file: the migration runner sends each file as a single query)
CREATE TABLE IF NOT EXISTS orders (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     INT UNSIGNED NOT NULL,
  status      ENUM('placed', 'confirmed', 'cancelled') NOT NULL DEFAULT 'placed',
  total       DECIMAL(12, 2) NOT NULL,              -- sum of price x quantity, in rupees
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_orders_user FOREIGN KEY (user_id) REFERENCES users(id)
);
