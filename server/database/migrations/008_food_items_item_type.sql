-- Split food into single dishes and combos (e.g. a full meal / package)
-- Existing rows become 'single'
ALTER TABLE food_items
  ADD COLUMN item_type ENUM('single', 'combo') NOT NULL DEFAULT 'single' AFTER name;
