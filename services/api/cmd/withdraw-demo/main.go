package main

import (
	"context"
	"fmt"
	"log"

	"mr-raw420/api/internal/config"
	"mr-raw420/api/internal/database"
)

func main() {
	if err := withdraw(); err != nil {
		log.Fatal(err)
	}
}

func withdraw() error {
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

	retired, err := tx.Exec(ctx, `
        UPDATE products SET status='archived', updated_at=NOW()
        WHERE status='active' AND deleted_at IS NULL
          AND sku ~ '^MR420-[A-Z]{4}-[0-9]{2}$'
    `)
	if err != nil {
		return err
	}

	if _, err := tx.Exec(ctx, `
        UPDATE categories
        SET image_url=CASE slug
            WHEN 'panjabi' THEN '/images/founder-panjabi.jpg'
            WHEN 'shirts' THEN '/images/founder-shirts.jpg'
            WHEN 'jackets' THEN '/images/founder-jackets.jpg'
            ELSE ''
        END
        WHERE image_url LIKE 'https://images.unsplash.com/%'
    `); err != nil {
		return err
	}

	if _, err := tx.Exec(ctx, `
        UPDATE banners SET image_url=CASE sort_order
            WHEN 1 THEN '/images/founder-jackets.jpg'
            WHEN 2 THEN '/images/founder-edit.jpg'
            WHEN 3 THEN '/images/founder-panjabi.jpg'
        END
        WHERE placement='featured_collection' AND sort_order IN (1,2,3)
          AND image_url LIKE 'https://images.unsplash.com/%'
    `); err != nil {
		return err
	}

	var visible, drafts, categories int
	if err := tx.QueryRow(ctx, `
        SELECT COUNT(*) FILTER (WHERE status='active'),
               COUNT(*) FILTER (WHERE status='draft' AND sku LIKE 'CONCEPT-%'),
               COUNT(DISTINCT category_id) FILTER (WHERE status='draft' AND sku LIKE 'CONCEPT-%')
        FROM products WHERE deleted_at IS NULL
    `).Scan(&visible, &drafts, &categories); err != nil {
		return err
	}

	if visible != 0 {
		return fmt.Errorf("%d unclassified active products require review; no changes applied", visible)
	}
	if err := tx.Commit(ctx); err != nil {
		return err
	}
	fmt.Printf("Archived %d demo products; %d active products; %d concept drafts across %d categories.\n",
		retired.RowsAffected(), visible, drafts, categories)
	return nil
}
