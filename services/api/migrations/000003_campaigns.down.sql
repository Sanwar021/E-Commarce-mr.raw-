DROP INDEX IF EXISTS idx_products_campaign;
ALTER TABLE products DROP COLUMN IF EXISTS campaign_slug;
DROP INDEX IF EXISTS idx_campaigns_active_sort;
DROP TABLE IF EXISTS campaigns;
