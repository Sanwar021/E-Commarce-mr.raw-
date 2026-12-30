package main

import (
	"context"
	"encoding/json"
	"flag"
	"fmt"
	"log"
	"os"
	"strings"

	"mr-raw420/api/internal/config"
	"mr-raw420/api/internal/database"
)

type concept struct {
	ID, Category, Name, Description, Fabric, Cut, Details, Colour, Sizes string
	ProposedSizeMeasurements, ImageConcept, Status                       string
	PriceBDT                                                             int
	Stock                                                                *int
	Sellable                                                             bool
}

func main() {
	path := flag.String("file", "../../docs/catalog/catalog-concepts.json", "catalog concept JSON")
	flag.Parse()
	if err := importCatalog(*path); err != nil {
		log.Fatal(err)
	}
}

func importCatalog(path string) error {
	contents, err := os.ReadFile(path)
	if err != nil {
		return err
	}
	var entries []concept
	if err := json.Unmarshal(contents, &entries); err != nil {
		return err
	}
	if len(entries) == 0 {
		return fmt.Errorf("catalog is empty")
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
	inserted := int64(0)
	seen := make(map[string]bool)
	for _, entry := range entries {
		if entry.ID == "" || entry.Name == "" || seen[entry.ID] || entry.Status != "Unpublished concept" || entry.Sellable || entry.Stock != nil || entry.PriceBDT <= 0 {
			return fmt.Errorf("invalid or duplicate concept %q", entry.ID)
		}
		seen[entry.ID] = true
		var categoryID string
		slug := strings.ReplaceAll(strings.ToLower(entry.Category), " ", "-")
		if err := tx.QueryRow(ctx, "SELECT id FROM categories WHERE slug = $1", slug).Scan(&categoryID); err != nil {
			return fmt.Errorf("category %s: %w", slug, err)
		}

		specs := map[string]string{
			"cut": entry.Cut, "colour": entry.Colour, "details": entry.Details,
			"proposedSizes": entry.Sizes, "measurementBrief": entry.ProposedSizeMeasurements,
			"photographyBrief": entry.ImageConcept, "inventory": "Unverified",
		}
		tag, err := tx.Exec(ctx, `
            INSERT INTO products (category_id, slug, sku, name, description, short_description,
                                  material, regular_price, specifications, status)
            VALUES ($1,$2,$3,$4,$5,$5,$6,$7,$8,'draft')
            ON CONFLICT (slug) DO NOTHING
        `, categoryID, "concept-"+entry.ID, "CONCEPT-"+strings.ToUpper(entry.ID),
			entry.Name, entry.Description, entry.Fabric, entry.PriceBDT, specs)
		if err != nil {
			return fmt.Errorf("concept %s: %w", entry.ID, err)
		}
		inserted += tag.RowsAffected()
	}
	var total, drafts, categories int
	if err := tx.QueryRow(ctx, `
        SELECT COUNT(*), COUNT(*) FILTER (WHERE status = 'draft'), COUNT(DISTINCT category_id)
        FROM products WHERE slug LIKE 'concept-%' AND sku LIKE 'CONCEPT-%' AND deleted_at IS NULL
    `).Scan(&total, &drafts, &categories); err != nil {
		return err
	}
	if err := tx.Commit(ctx); err != nil {
		return err
	}
	fmt.Printf("Inserted %d; catalog contains %d records (%d drafts) across %d categories.\n", inserted, total, drafts, categories)
	return nil
}
