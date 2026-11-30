-- Link each food item to its category, and keep Cloudinary's public_id for deleting images
ALTER TABLE food_items
  ADD COLUMN category_id     INT UNSIGNED NULL AFTER id,
  ADD COLUMN image_public_id VARCHAR(255) NULL AFTER image_url,
  ADD CONSTRAINT fk_food_items_category
    FOREIGN KEY (category_id) REFERENCES categories(id);