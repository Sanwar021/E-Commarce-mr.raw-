package main

import (
	"context"
	"fmt"
	"log"
	"os"
	"path/filepath"

	"mr-raw420/api/internal/config"
	"mr-raw420/api/internal/database"
)

type patchItem struct {
	Slug      string
	SKU       string
	ImageURL  string
	AltText   string
	Color     string
	ColorHex  string
}

var items = []patchItem{
	{
		Slug:     "concept-t-shirts-17",
		SKU:      "CONCEPT-T-SHIRTS-17",
		ImageURL: "/products/t-shirts-17/hero.webp",
		AltText:  "Sand boxy crew tee in modal jersey with rolled cuffs",
		Color:    "Sand",
		ColorHex: "#C3AD90",
	},
}

func main() {
	if err := run(); err != nil {
		log.Fatal(err)
	}
}

func run() error {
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

	for _, it := range items {
		disk := filepath.Join("../../apps/web/public", filepath.FromSlash(it.ImageURL[1:]))
		raw, err := os.ReadFile(disk)
		if err != nil {
			return fmt.Errorf("read %s: %w", disk, err)
		}
		if len(raw) < 12 || string(raw[:4]) != "RIFF" || string(raw[8:12]) != "WEBP" {
			return fmt.Errorf("%s is not a valid WebP", disk)
		}

		var productID string
		if err := tx.QueryRow(ctx, `SELECT id FROM products WHERE slug=$1 AND sku=$2 AND deleted_at IS NULL`, it.Slug, it.SKU).Scan(&productID); err != nil {
			return fmt.Errorf("find %s: %w", it.SKU, err)
		}

		if _, err := tx.Exec(ctx, `
			INSERT INTO product_images (product_id, url, alt_text, sort_order, is_primary, color)
			SELECT $1, $2, $3, 0, TRUE, $4
			WHERE NOT EXISTS (SELECT 1 FROM product_images WHERE product_id=$1 AND url=$2)
		`, productID, it.ImageURL, it.AltText, it.Color); err != nil {
			return fmt.Errorf("insert image %s: %w", it.SKU, err)
		}

		tag, err := tx.Exec(ctx, `
			UPDATE product_variants
			SET color_hex = $1
			WHERE product_id = $2 AND LOWER(color) = LOWER($3)
		`, it.ColorHex, productID, it.Color)
		if err != nil {
			return fmt.Errorf("update swatch %s: %w", it.SKU, err)
		}

		fmt.Printf("Linked %s -> %s (updated %d %s variant swatches to %s)\n", it.SKU, it.ImageURL, tag.RowsAffected(), it.Color, it.ColorHex)
	}

	return tx.Commit(ctx)
}
