package main

import (
	"context"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"strings"

	"mr-raw420/api/internal/config"
	"mr-raw420/api/internal/database"
)

var paletteHex = map[string]string{
	"chalk":      "#F4F3EE",
	"ink":        "#182231",
	"stone":      "#92887D",
	"olive grey": "#656657",
	"umber":      "#593E28",
	"mist blue":  "#8D9FAF",
	"graphite":   "#414144",
	"sand":       "#C3AD90",
	"deep teal":  "#00515A",
	"oxblood":    "#62232E",
}

func slugColor(c string) string {
	return strings.ReplaceAll(strings.ToLower(strings.TrimSpace(c)), " ", "-")
}

func main() {
	if err := run(); err != nil {
		log.Fatal(err)
	}
}

func run() error {
	const webPublic = "../../apps/web/public"
	ctx := context.Background()
	pool, err := database.Connect(ctx, config.Load().DatabaseURL)
	if err != nil {
		return err
	}
	defer pool.Close()

	tx, err := pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	// 1. Find all active non-deleted products that have zero images.
	rows, err := tx.Query(ctx, `
		SELECT p.id, p.sku, p.name, c.slug,
		       COALESCE((SELECT v.color FROM product_variants v WHERE v.product_id = p.id ORDER BY v.id LIMIT 1), 'Chalk')
		FROM products p
		JOIN categories c ON c.id = p.category_id
		WHERE p.status = 'active' AND p.deleted_at IS NULL
		  AND NOT EXISTS (SELECT 1 FROM product_images pi WHERE pi.product_id = p.id)
		ORDER BY c.slug, p.sku
	`)
	if err != nil {
		return err
	}

	type missingProd struct {
		id, sku, name, catSlug, color string
	}
	var missing []missingProd
	for rows.Next() {
		var m missingProd
		if err := rows.Scan(&m.id, &m.sku, &m.name, &m.catSlug, &m.color); err != nil {
			rows.Close()
			return err
		}
		missing = append(missing, m)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return err
	}

	// Cache verified asset paths
	verified := make(map[string]bool)
	linked := 0
	for _, m := range missing {
		cKey := strings.ToLower(strings.TrimSpace(m.color))
		if _, ok := paletteHex[cKey]; !ok {
			cKey = "chalk"
		}
		url := fmt.Sprintf("/images/catalog-colorways/%s/%s.webp", m.catSlug, slugColor(cKey))
		if !verified[url] {
			disk := filepath.Join(webPublic, filepath.FromSlash(strings.TrimPrefix(url, "/")))
			raw, err := os.ReadFile(disk)
			if err != nil {
				return fmt.Errorf("missing colorway file %s for %s: %w", disk, m.sku, err)
			}
			if len(raw) < 12 || string(raw[:4]) != "RIFF" || string(raw[8:12]) != "WEBP" {
				return fmt.Errorf("invalid WebP: %s", disk)
			}
			verified[url] = true
		}

		if _, err := tx.Exec(ctx, `
			INSERT INTO product_images (product_id, url, alt_text, sort_order, is_primary, color)
			VALUES ($1, $2, $3, 0, TRUE, $4)
		`, m.id, url, m.name, m.color); err != nil {
			return fmt.Errorf("insert image for %s: %w", m.sku, err)
		}
		linked++
	}

	// 2. Fix wrong #0A0A0A placeholder color swatches across all variants matching official palette colors.
	swatchesFixed := int64(0)
	for colorLower, hex := range paletteHex {
		tag, err := tx.Exec(ctx, `
			UPDATE product_variants
			SET color_hex = $1
			WHERE LOWER(TRIM(color)) = $2
			  AND (color_hex IS NULL OR color_hex = '' OR UPPER(color_hex) = '#0A0A0A')
		`, hex, colorLower)
		if err != nil {
			return fmt.Errorf("update swatch %s: %w", colorLower, err)
		}
		swatchesFixed += tag.RowsAffected()
	}

	// 3. Final gate: zero active products may remain without an image.
	var remaining int
	if err := tx.QueryRow(ctx, `
		SELECT COUNT(*)
		FROM products p
		WHERE p.status = 'active' AND p.deleted_at IS NULL
		  AND NOT EXISTS (SELECT 1 FROM product_images pi WHERE pi.product_id = p.id)
	`).Scan(&remaining); err != nil {
		return err
	}
	if remaining > 0 {
		return fmt.Errorf("%d active products still missing images", remaining)
	}

	var totalActive int
	if err := tx.QueryRow(ctx, `SELECT COUNT(*) FROM products WHERE status = 'active' AND deleted_at IS NULL`).Scan(&totalActive); err != nil {
		return err
	}

	if err := tx.Commit(ctx); err != nil {
		return err
	}
	fmt.Printf("Linked %d missing products (total active: %d, remaining missing: %d). Fixed %d variant color swatches.\n",
		linked, totalActive, remaining, swatchesFixed)
	return nil
}
