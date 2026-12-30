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

var categoryImages = map[string]string{
	"panjabi":     "/images/founder-panjabi.jpg",
	"t-shirts":    "/images/categories/t-shirts.webp",
	"shirts":      "/images/founder-shirts.jpg",
	"jackets":     "/images/founder-jackets.jpg",
	"hoodies":     "/images/categories/hoodies.webp",
	"sweatshirts": "/images/categories/sweatshirts.webp",
	"coats":       "/images/categories/coats.webp",
	"pants":       "/images/categories/pants.webp",
	"baggy-pants": "/images/categories/baggy-pants.webp",
	"shoes":       "/images/categories/shoes.webp",
	"sunglasses":  "/images/categories/sunglasses.webp",
	"jubba":       "/images/categories/jubba.webp",
	"kurta":       "/images/categories/kurta.webp",
	"shackets":    "/images/founder-hero/library.webp",
}

func main() {
	if err := publish(); err != nil {
		log.Fatal(err)
	}
}

func publish() error {
	const webPublic = "../../apps/web/public"
	for slug, url := range categoryImages {
		diskPath := filepath.Join(webPublic, filepath.FromSlash(strings.TrimPrefix(url, "/")))
		raw, err := os.ReadFile(diskPath)
		if err != nil {
			return fmt.Errorf("missing image for category %q at %s: %w", slug, diskPath, err)
		}
		if strings.HasSuffix(url, ".webp") && (len(raw) < 12 || string(raw[:4]) != "RIFF" || string(raw[8:12]) != "WEBP") {
			return fmt.Errorf("category %q image %s is not a valid WebP", slug, diskPath)
		}
	}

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

	updated := 0
	for slug, url := range categoryImages {
		tag, err := tx.Exec(ctx, `
			UPDATE categories
			SET image_url = $1, updated_at = NOW()
			WHERE slug = $2
		`, url, slug)
		if err != nil {
			return fmt.Errorf("update %s: %w", slug, err)
		}
		if tag.RowsAffected() == 0 {
			return fmt.Errorf("category slug %q not found in database", slug)
		}
		updated += int(tag.RowsAffected())
	}

	var empty int
	if err := tx.QueryRow(ctx, `SELECT COUNT(*) FROM categories WHERE is_active AND COALESCE(TRIM(image_url), '') = ''`).Scan(&empty); err != nil {
		return err
	}
	if empty > 0 {
		return fmt.Errorf("%d active categories still have empty image_url", empty)
	}

	if err := tx.Commit(ctx); err != nil {
		return err
	}
	fmt.Printf("Updated %d categories; 0 active categories missing images.\n", updated)
	return nil
}
