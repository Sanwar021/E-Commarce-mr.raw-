package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"strings"

	"mr-raw420/api/internal/config"
	"mr-raw420/api/internal/database"
)

type slide struct {
	Title, Subtitle, CTALabel, CTAHref  string
	SecondaryCTALabel, SecondaryCTAHref string
	ImageURL, LegacyImageURL            string
}

func main() {
	if err := publish(); err != nil {
		log.Fatal(err)
	}
}

func publish() error {
	const web = "../../apps/web"
	data, err := os.ReadFile(filepath.Join(web, "src/data/founder-hero.json"))
	if err != nil {
		return err
	}
	var slides []slide
	if err := json.Unmarshal(data, &slides); err != nil {
		return err
	}
	if len(slides) != 7 {
		return fmt.Errorf("expected seven hero slides, got %d", len(slides))
	}
	seen := make(map[string]bool)
	for _, s := range slides {
		name, ok := strings.CutPrefix(s.ImageURL, "/images/founder-hero/")
		if !ok || filepath.Base(name) != name || !strings.HasSuffix(name, ".webp") || seen[s.ImageURL] {
			return fmt.Errorf("invalid or duplicate hero asset %q", s.ImageURL)
		}
		seen[s.ImageURL] = true
		if _, err := os.Stat(filepath.Join(web, "public/images/founder-hero", name)); err != nil {
			return err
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

	// Keep each existing banner's ID when replacing a seeded hero image.
	for i, s := range slides {
		tag, err := tx.Exec(ctx, `
            UPDATE banners SET title=$1, subtitle=$2, cta_label=$3, cta_href=$4,
                secondary_cta_label=$5, secondary_cta_href=$6, image_url=$7,
                sort_order=$8, is_active=TRUE, updated_at=NOW()
            WHERE placement='hero' AND (image_url=$7 OR ($9<>'' AND image_url=$9))
        `, s.Title, s.Subtitle, s.CTALabel, s.CTAHref, s.SecondaryCTALabel, s.SecondaryCTAHref, s.ImageURL, i+1, s.LegacyImageURL)
		if err != nil {
			return err
		}
		switch tag.RowsAffected() {
		case 0:
			_, err = tx.Exec(ctx, `
                INSERT INTO banners (title, subtitle, cta_label, cta_href, secondary_cta_label,
                    secondary_cta_href, image_url, sort_order, placement)
                VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'hero')
            `, s.Title, s.Subtitle, s.CTALabel, s.CTAHref, s.SecondaryCTALabel, s.SecondaryCTAHref, s.ImageURL, i+1)
			if err != nil {
				return err
			}
		case 1:
		default:
			return fmt.Errorf("multiple hero banners match %s", s.ImageURL)
		}
	}
	var active int
	if err := tx.QueryRow(ctx, "SELECT COUNT(*) FROM banners WHERE placement='hero' AND is_active").Scan(&active); err != nil {
		return err
	}
	if active != len(slides) {
		return fmt.Errorf("found %d active hero banners; review extra banners before replacing them", active)
	}
	if err := tx.Commit(ctx); err != nil {
		return err
	}
	fmt.Printf("Published %d active founder hero slides.\n", active)
	return nil
}
