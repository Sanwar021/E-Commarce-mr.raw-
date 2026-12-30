-- Reusable Seasonal & Editorial Campaigns (ISO/IEC 27002 §8.9 config-driven, no hardcoded sales)
CREATE TABLE IF NOT EXISTS campaigns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(120) NOT NULL UNIQUE,
    title VARCHAR(200) NOT NULL,
    headline VARCHAR(240) NOT NULL DEFAULT '',
    subtitle TEXT NOT NULL DEFAULT '',
    badge_label VARCHAR(64) NOT NULL DEFAULT '',
    image_url TEXT NOT NULL DEFAULT '',
    cta_label VARCHAR(80) NOT NULL DEFAULT 'Explore Collection',
    cta_href VARCHAR(255) NOT NULL DEFAULT '/shop',
    discount_percent NUMERIC(5,2) CHECK (discount_percent IS NULL OR (discount_percent >= 0 AND discount_percent <= 90)),
    eligible_categories TEXT[] NOT NULL DEFAULT '{}'::text[],
    starts_at TIMESTAMPTZ,
    ends_at TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_campaigns_active_sort ON campaigns(is_active, sort_order);

-- Add optional campaign tag on products for admin assignment
ALTER TABLE products
    ADD COLUMN IF NOT EXISTS campaign_slug VARCHAR(120) NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_products_campaign ON products(campaign_slug) WHERE deleted_at IS NULL;
