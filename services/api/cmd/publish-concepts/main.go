package main

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"flag"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"regexp"
	"strings"

	"mr-raw420/api/internal/config"
	"mr-raw420/api/internal/database"
)

type approval struct {
	ID, Colour, ColourHex string
	Sizes                 []string
	Views                 []string
}

var conceptID = regexp.MustCompile("^[a-z][a-z-]+-[0-9]{2}$")
var swatch = regexp.MustCompile("^#[0-9a-fA-F]{6}$")
var viewName = regexp.MustCompile("^[a-z]+(-[a-z]+)*$")

func main() {
	manifest := flag.String("manifest", "../../docs/catalog/approved-product-images.json", "approved images and proposed variants")
	showPreviews := flag.Bool("show-previews", false, "also list unphotographed designs as coming soon")
	flag.Parse()
	if err := publish(*manifest, *showPreviews); err != nil {
		log.Fatal(err)
	}
}

func publish(manifest string, showPreviews bool) error {
	data, err := os.ReadFile(manifest)
	if err != nil {
		return err
	}
	var approvals []approval
	if err := json.Unmarshal(data, &approvals); err != nil {
		return err
	}
	if len(approvals) == 0 {
		return fmt.Errorf("approval manifest is empty")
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
	used := make(map[[32]byte]string)
	seen := make(map[string]bool)
	for _, item := range approvals {
		if !conceptID.MatchString(item.ID) || seen[item.ID] || item.Colour == "" || !swatch.MatchString(item.ColourHex) || len(item.Sizes) == 0 || len(item.Views) == 0 || item.Views[0] != "hero" {
			return fmt.Errorf("invalid approval for %q", item.ID)
		}
		seen[item.ID] = true
		var id, status string
		err := tx.QueryRow(ctx, `SELECT id, status FROM products
            WHERE slug=$1 AND sku=$2 AND deleted_at IS NULL FOR UPDATE`,
			"concept-"+item.ID, "CONCEPT-"+strings.ToUpper(item.ID)).Scan(&id, &status)
		if err != nil {
			return fmt.Errorf("%s: %w", item.ID, err)
		}
		for i, view := range item.Views {
			if !viewName.MatchString(view) {
				return fmt.Errorf("%s: invalid view %q", item.ID, view)
			}
			file := item.ID + "/" + view + ".webp"
			raw, err := os.ReadFile(filepath.Join("../../apps/web/public/products", filepath.FromSlash(file)))
			if err != nil {
				return err
			}
			if len(raw) < 12 || string(raw[:4]) != "RIFF" || string(raw[8:12]) != "WEBP" {
				return fmt.Errorf("%s is not a WebP", file)
			}
			hash := sha256.Sum256(raw)
			if existing, duplicate := used[hash]; duplicate {
				return fmt.Errorf("%s duplicates %s", file, existing)
			}
			used[hash] = file
			url := "/products/" + file
			if _, err := tx.Exec(ctx, `INSERT INTO product_images
                (product_id, url, alt_text, sort_order, is_primary, color)
                SELECT $1,$2,$3,$4,$5,$6 WHERE NOT EXISTS (
                  SELECT 1 FROM product_images WHERE product_id=$1 AND url=$2
                )`, id, url, item.Colour+" product concept, "+strings.ReplaceAll(view, "-", " "), i, i == 0, item.Colour); err != nil {
				return err
			}
		}
		if status != "draft" && status != "active" {
			return fmt.Errorf("%s is %s", item.ID, status)
		}
		for i, size := range item.Sizes {
			sku := fmt.Sprintf("CONCEPT-%s-%02d", strings.ToUpper(item.ID), i+1)
			if _, err := tx.Exec(ctx, `INSERT INTO product_variants
                (product_id,sku,size,color,color_hex,stock_quantity) VALUES ($1,$2,$3,$4,$5,0)
                ON CONFLICT (product_id,size,color) DO NOTHING`, id, sku, size, item.Colour, item.ColourHex); err != nil {
				return err
			}
		}
		var stocked int
		if err := tx.QueryRow(ctx, "SELECT COUNT(*) FROM product_variants WHERE product_id=$1 AND stock_quantity>0", id).Scan(&stocked); err != nil {
			return err
		}
		if stocked != 0 && status == "draft" {
			return fmt.Errorf("%s has existing positive stock; review before publishing", item.ID)
		}
		if _, err := tx.Exec(ctx, `UPDATE products SET status='active', updated_at=NOW() WHERE id=$1`, id); err != nil {
			return err
		}
	}
	if showPreviews {
		tag, err := tx.Exec(ctx, `UPDATE products p SET status='active', updated_at=NOW()
            WHERE p.status='draft' AND p.deleted_at IS NULL AND p.sku LIKE 'CONCEPT-%'
              AND p.slug LIKE 'concept-%'
              AND NOT EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id=p.id AND v.stock_quantity>0)`)
		if err != nil {
			return err
		}
		fmt.Printf("Made %d additional concept previews visible.\n", tag.RowsAffected())
	}
	if err := tx.Commit(ctx); err != nil {
		return err
	}
	fmt.Printf("Verified assets for %d concepts; approved drafts are visible with zero stock.\n", len(approvals))
	return nil
}
