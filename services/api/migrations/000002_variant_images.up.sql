-- Optional color tag on product_images so selecting a color shows its matching image
ALTER TABLE product_images
    ADD COLUMN IF NOT EXISTS color VARCHAR(64) NOT NULL DEFAULT '';

-- Optional campaign metadata on store_settings is already JSONB; no schema change needed there.
CREATE INDEX IF NOT EXISTS idx_product_images_product_color
    ON product_images(product_id, color);
