-- The items in each order. Name, type and price are COPIED from food_items at checkout,
-- so an old order still shows what the customer actually paid even if the admin later
-- changes the price or deletes the item (food_id then becomes NULL).
CREATE TABLE IF NOT EXISTS order_items (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id      INT UNSIGNED NOT NULL,
  food_id       INT UNSIGNED NULL,
  name          VARCHAR(255)   NOT NULL,
  item_type     ENUM('single', 'combo') NOT NULL,
  dietary_type  ENUM('Vegetarian', 'Non-Vegetarian') NOT NULL,
  price         DECIMAL(10, 2) NOT NULL,             -- price per plate at checkout
  quantity      INT UNSIGNED   NOT NULL,             -- plates
  CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_order_items_food  FOREIGN KEY (food_id)  REFERENCES food_items(id) ON DELETE SET NULL
);
