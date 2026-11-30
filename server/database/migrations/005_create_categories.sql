-- Service categories (Food, Decoration, ...). Already exists on the live database;
-- this creates it on a fresh one so later migrations can point to it.
CREATE TABLE IF NOT EXISTS categories (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name         VARCHAR(100)  NOT NULL UNIQUE,
  description  VARCHAR(255)  NULL,
  image_url    VARCHAR(500)  NULL,
  status       ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);