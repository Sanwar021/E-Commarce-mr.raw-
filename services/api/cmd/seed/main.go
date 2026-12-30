package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"strings"

	"mr-raw420/api/internal/config"
	"mr-raw420/api/internal/database"
)

type colorSpec struct {
	Name string
	Hex  string
}

var palette = map[string]colorSpec{
	"Black":      {"Black", "#0A0A0A"},
	"White":      {"White", "#FAF9F6"},
	"Cream":      {"Cream", "#F2ECE1"},
	"Beige":      {"Beige", "#D6C6B2"},
	"Navy":       {"Navy", "#1A2538"},
	"Olive":      {"Olive", "#4A5240"},
	"Brown":      {"Brown", "#5A3E2B"},
	"Grey":       {"Grey", "#8B8C89"},
	"Charcoal":   {"Charcoal", "#2B2C2E"},
	"Maroon":     {"Maroon", "#5C1E26"},
	"Burgundy":   {"Burgundy", "#4A1822"},
	"Deep Green": {"Deep Green", "#1E3A2F"},
}

type categoryBlueprint struct {
	Name      string
	Slug      string
	GroupName string
	Desc      string
	Image     string
	Sort      int
	Sizes     []string
	BasePrice float64
	PriceStep float64
	Material  string
	Styles    []string
	Names     []string
	Colors    [][]string
	Images    []string
	Winter    bool
}

func slugify(s string) string {
	s = strings.ToLower(strings.TrimSpace(s))
	var b strings.Builder
	prevDash := false
	for _, r := range s {
		if (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9') {
			b.WriteRune(r)
			prevDash = false
		} else if !prevDash {
			b.WriteByte('-')
			prevDash = true
		}
	}
	return strings.Trim(b.String(), "-")
}

func main() {
	cfg := config.Load()
	ctx := context.Background()
	pool, err := database.Connect(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("connect db: %v", err)
	}
	defer pool.Close()

	if err := database.RunMigrations(ctx, pool, "./migrations"); err != nil {
		log.Fatalf("run migrations: %v", err)
	}

	// 1. Roles
	for _, r := range [][2]string{
		{"customer", "Standard storefront customer"},
		{"super_admin", "Full system access"},
		{"admin", "Store administration"},
		{"order_manager", "Manage orders and shipping"},
		{"inventory_manager", "Manage products and stock"},
		{"content_manager", "Manage banners and store content"},
	} {
		_, _ = pool.Exec(ctx, `INSERT INTO roles (name, description) VALUES ($1, $2) ON CONFLICT (name) DO NOTHING`, r[0], r[1])
	}

	// 2. Store Settings (configurable in Admin — never fake unverified claims)
	settings := map[string]any{
		"announcement": map[string]any{
			"enabled": true,
			"text":    "MR RAW420 — WINTER COLLECTION & NEW SEASON MENSWEAR",
		},
		"brand": map[string]any{
			"name":    "MR RAW420",
			"tagline": "Define Your Style. Own Your Identity.",
			"email":   "support@mrraw420.example",
			"phone":   "+880 1XXX-XXXXXX (Configure in Admin)",
			"address": "Dhaka, Bangladesh (Configure in Admin)",
		},
		"delivery": map[string]any{
			"insideDhakaCharge":  70,
			"outsideDhakaCharge": 130,
			"freeDeliveryAbove":  0,
			"insideDhakaEta":     "Configurable in Admin",
			"outsideDhakaEta":    "Configurable in Admin",
		},
		"payments": map[string]any{
			"codEnabled":    true,
			"bkashEnabled":  true,
			"bkashNumber":   "01XXXXXXXXX (Configure in Admin)",
			"nagadEnabled":  true,
			"nagadNumber":   "01XXXXXXXXX (Configure in Admin)",
			"onlineGateway": "Not configured",
		},
		"winter_campaign": map[string]any{
			"enabled":   true,
			"title":     "MR RAW420 — WINTER COLLECTION",
			"headline":  "ELEVATE YOUR WINTER WARDROBE.",
			"subtitle":  "Discover refined layers, contemporary essentials and premium winter styles.",
			"imageUrl":  "/images/winter-sale-campaign.jpg",
			"ctaLabel":  "Shop Winter Collection",
			"ctaHref":   "/shop?category=jackets",
			"startsAt":  "",
			"endsAt":    "",
		},
	}
	for k, v := range settings {
		raw, _ := json.Marshal(v)
		_, _ = pool.Exec(ctx, `
			INSERT INTO store_settings (key, value) VALUES ($1, $2)
			ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
		`, k, raw)
	}

	// 3. All 14 Requested Men's Fashion Categories (12 unique products each = 168 products)
	blueprints := []categoryBlueprint{
		{
			Name: "Panjabi", Slug: "panjabi", GroupName: "Traditional Wear",
			Desc:      "Refined Bangladeshi Panjabis with minimal collar craft, jacquard weaves, and crisp tailoring.",
			Image:     "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=900&q=85",
			Sort: 1, Sizes: []string{"38", "40", "42", "44"}, BasePrice: 2450, PriceStep: 180,
			Material: "100% Egyptian-Style Combed Cotton",
			Styles:   []string{"Classic", "Minimalist", "Premium", "Traditional", "Contemporary", "Festive", "Modern", "Tailored", "Minimalist", "Premium", "Classic", "Contemporary"},
			Names: []string{
				"Sartorial Ivory Cotton Panjabi", "Tonal Collar Jacquard Panjabi", "Heritage Silk-Blend Festive Panjabi",
				"Minimal Concealed-Placket Panjabi", "Textured Slub Linen Panjabi", "Evening Embroidered Mandarin Panjabi",
				"Atelier Pleat-Front Panjabi", "Fine Pinstripe Formal Panjabi", "Warm Ecru Handloom Panjabi",
				"Regal Matte Satin Panjabi", "Everyday Breathable Poplin Panjabi", "Architectural Seam-Line Panjabi",
			},
			Colors: [][]string{
				{"Cream", "White", "Black"}, {"Charcoal", "Navy", "Beige"}, {"Burgundy", "Maroon", "Black"},
				{"White", "Cream", "Olive"}, {"Beige", "Brown", "Cream"}, {"Deep Green", "Black", "Charcoal"},
				{"Navy", "Grey", "White"}, {"Black", "Charcoal", "Navy"}, {"Cream", "Beige", "Brown"},
				{"Maroon", "Burgundy", "Navy"}, {"White", "Grey", "Navy"}, {"Olive", "Charcoal", "Cream"},
			},
			Images: []string{
				"https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1597983073493-88cd35cf93b0?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=900&q=85",
				"/images/hero-traditional.jpg",
				"https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=900&q=85",
			},
		},
		{
			Name: "T-shirts", Slug: "t-shirts", GroupName: "Clothing",
			Desc:      "Heavyweight combed cotton tees, relaxed drop-shoulders, and refined everyday crewnecks.",
			Image:     "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=85",
			Sort: 2, Sizes: []string{"S", "M", "L", "XL", "XXL"}, BasePrice: 850, PriceStep: 75,
			Material: "100% Combed Cotton (220–260 GSM)",
			Styles:   []string{"Classic", "Oversized", "Minimalist", "Streetwear", "Premium", "Casual", "Modern", "Oversized", "Contemporary", "Relaxed", "Minimalist", "Streetwear"},
			Names: []string{
				"Heavyweight Essential Crew Tee", "Boxy Drop-Shoulder Heavy Tee", "Ribbed Mock-Neck Knit Tee",
				"Garment-Dyed Vintage Wash Tee", "Mercerized Smooth Pima Tee", "Structured Pocket Everyday Tee",
				"Relaxed Raglan Studio Tee", "Acid-Fade Oversized Street Tee", "Waffle-Knit Textured Tee",
				"Longline Curved-Hem Tee", "Split-Hem Minimalist Jersey Tee", "Contrast-Stitch Archival Tee",
			},
			Colors: [][]string{
				{"Black", "White", "Grey"}, {"Charcoal", "Beige", "Cream"}, {"Olive", "Black", "Cream"},
				{"Brown", "Beige", "Charcoal"}, {"White", "Navy", "Black"}, {"Navy", "Grey", "Olive"},
				{"Cream", "Brown", "Black"}, {"Charcoal", "Grey", "Black"}, {"Beige", "Cream", "Olive"},
				{"Deep Green", "Black", "White"}, {"Maroon", "Burgundy", "Charcoal"}, {"Grey", "Navy", "White"},
			},
			Images: []string{
				"https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=900&q=85",
				"/images/hero-essentials.jpg",
				"https://images.unsplash.com/photo-1503341504253-dff4815485f1?auto=format&fit=crop&w=900&q=85",
			},
		},
		{
			Name: "Shirts", Slug: "shirts", GroupName: "Clothing",
			Desc:      "Crisp Oxford button-downs, brushed winter flannels, linen blends, and tailored evening shirts.",
			Image:     "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=900&q=85",
			Sort: 3, Sizes: []string{"S", "M", "L", "XL", "XXL"}, BasePrice: 1650, PriceStep: 110,
			Material: "Brushed Cotton Oxford / Linen-Cotton Blend",
			Styles:   []string{"Formal", "Classic", "Casual", "Minimalist", "Premium", "Modern", "Winter", "Contemporary", "Casual", "Formal", "Relaxed", "Tailored"},
			Names: []string{
				"Brushed Oxford Button-Down Shirt", "Milanese Tailored Poplin Shirt", "Textured Linen Blend Resort Shirt",
				"Concealed-Placket Minimal Shirt", "Heavyweight Twill Winter Shirt", "Micro-Check Heritage Flannel Shirt",
				"Corduroy Overshirt Collar Shirt", "Camp-Collar Viscose Drape Shirt", "Garment-Washed Chambray Shirt",
				"French-Cuff Evening Dress Shirt", "Double-Pocket Utility Poplin Shirt", "Striped Sartorial Cotton Shirt",
			},
			Colors: [][]string{
				{"White", "Navy", "Beige"}, {"White", "Cream", "Black"}, {"Cream", "Beige", "Olive"},
				{"Black", "Charcoal", "White"}, {"Brown", "Charcoal", "Deep Green"}, {"Maroon", "Navy", "Brown"},
				{"Olive", "Brown", "Beige"}, {"Beige", "Cream", "Navy"}, {"Navy", "Grey", "White"},
				{"White", "Black", "Burgundy"}, {"Grey", "Olive", "Charcoal"}, {"Cream", "Navy", "Grey"},
			},
			Images: []string{
				"https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1620012253295-c15cc3e65df4?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1563630423918-b58f07336ac9?auto=format&fit=crop&w=900&q=85",
			},
			Winter: true,
		},
		{
			Name: "Jackets", Slug: "jackets", GroupName: "Clothing",
			Desc:      "Architectural winter field jackets, leather bombers, matte shells, and structured blousons.",
			Image:     "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&q=85",
			Sort: 4, Sizes: []string{"S", "M", "L", "XL", "XXL"}, BasePrice: 3650, PriceStep: 290,
			Material: "Weather-Resistant Matte Shell / Wool-Blend Twill",
			Styles:   []string{"Winter", "Premium", "Classic", "Streetwear", "Modern", "Minimalist", "Contemporary", "Casual", "Tailored", "Winter", "Premium", "Streetwear"},
			Names: []string{
				"Matte Nylon Field Jacket", "Heritage Suede-Touch Bomber Jacket", "Minimalist Zip Harrington Jacket",
				"Heavyweight Quilted Puffer Jacket", "Italian Collar Wool Blouson", "Storm-Flap Utility Parka Jacket",
				"Clean Cropped Trucker Jacket", "Double-Zip Tech Shell Jacket", "Shearling-Trim Aviator Jacket",
				"Stand-Collar Insulated Down Jacket", "Raw Twill Chore Jacket", "Biker-Minimal Faux Leather Jacket",
			},
			Colors: [][]string{
				{"Black", "Olive", "Charcoal"}, {"Brown", "Beige", "Black"}, {"Navy", "Charcoal", "Cream"},
				{"Charcoal", "Black", "Deep Green"}, {"Brown", "Charcoal", "Camel"}, {"Olive", "Black", "Beige"},
				{"Beige", "Brown", "Black"}, {"Black", "Grey", "Navy"}, {"Brown", "Black", "Cream"},
				{"Deep Green", "Black", "Charcoal"}, {"Olive", "Navy", "Brown"}, {"Black", "Burgundy", "Charcoal"},
			},
			Images: []string{
				"https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1548883354-94bcfe321cbb?auto=format&fit=crop&w=900&q=85",
				"/images/hero-outerwear.jpg",
				"/images/winter-sale-campaign.jpg",
			},
			Winter: true,
		},
		{
			Name: "Hoodies", Slug: "hoodies", GroupName: "Clothing",
			Desc:      "Heavyweight brushed-fleece hoodies built with structured hoods and tonal matte detailing.",
			Image:     "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=900&q=85",
			Sort: 5, Sizes: []string{"S", "M", "L", "XL", "XXL"}, BasePrice: 2150, PriceStep: 120,
			Material: "80% Cotton / 20% Polyester Brushed Fleece (380 GSM)",
			Styles:   []string{"Winter", "Oversized", "Minimalist", "Streetwear", "Classic", "Casual", "Premium", "Modern", "Oversized", "Contemporary", "Winter", "Streetwear"},
			Names: []string{
				"Core Heavyweight Pullover Hoodie", "Boxy Drop-Shoulder Fleece Hoodie", "No-Drawcord Minimalist Hoodie",
				"Full-Zip Double-Ended Hoodie", "Garment-Dyed Vintage Wash Hoodie", "Structured Waffle-Lined Hoodie",
				"Quarter-Zip Anorak Fleece Hoodie", "Piped-Seam Archival Hoodie", "Thermal Heavy Rib Hoodie",
				"Split-Hem Relaxed Studio Hoodie", "Contrast-Panel Street Hoodie", "Soft-Brushed Lounge Hoodie",
			},
			Colors: [][]string{
				{"Black", "Grey", "Cream"}, {"Charcoal", "Brown", "Beige"}, {"Olive", "Black", "Cream"},
				{"Charcoal", "Black", "Navy"}, {"Brown", "Beige", "Grey"}, {"Deep Green", "Charcoal", "Black"},
				{"Navy", "Cream", "Grey"}, {"Maroon", "Black", "Charcoal"}, {"Beige", "Cream", "Brown"},
				{"Grey", "Black", "Olive"}, {"Burgundy", "Charcoal", "Cream"}, {"Black", "Olive", "White"},
			},
			Images: []string{
				"https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1578768079052-aa76e52ff62e?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1509942774463-acf339cf87d5?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=900&q=85",
				"/images/hero-outerwear.jpg",
			},
			Winter: true,
		},
		{
			Name: "Sweatshirts", Slug: "sweatshirts", GroupName: "Clothing",
			Desc:      "Refined French-terry crewnecks, half-zips, and minimal winter pullovers.",
			Image:     "https://images.unsplash.com/photo-1578768079052-aa76e52ff62e?auto=format&fit=crop&w=900&q=85",
			Sort: 6, Sizes: []string{"S", "M", "L", "XL", "XXL"}, BasePrice: 1850, PriceStep: 110,
			Material: "100% French Terry Cotton (340 GSM)",
			Styles:   []string{"Minimalist", "Classic", "Winter", "Casual", "Oversized", "Modern", "Premium", "Contemporary", "Streetwear", "Relaxed", "Classic", "Winter"},
			Names: []string{
				"Minimal Loopback Crewneck", "Structured Half-Zip Collar Sweatshirt", "Heavyweight Raglan Fleece Crew",
				"Mock-Neck Brushed Pullover", "Vintage Garment-Dyed Crewneck", "Drop-Shoulder Boxy Sweatshirt",
				"Ribbed-Side Panel Atelier Crew", "Waffle-Weave Winter Sweatshirt", "Clean Pocket Utility Crewneck",
				"Double-Collar Layered Sweatshirt", "Tonal-Embroidery Heritage Crew", "Soft Thermal Knit Sweatshirt",
			},
			Colors: [][]string{
				{"Brown", "Grey", "Black"}, {"Navy", "Cream", "Charcoal"}, {"Beige", "Olive", "Black"},
				{"Charcoal", "Cream", "Brown"}, {"Olive", "Grey", "Black"}, {"Black", "Cream", "Burgundy"},
				{"Deep Green", "Beige", "Grey"}, {"Maroon", "Black", "Cream"}, {"Grey", "Navy", "White"},
				{"Cream", "Brown", "Olive"}, {"Burgundy", "Navy", "Charcoal"}, {"Charcoal", "Olive", "Beige"},
			},
			Images: []string{
				"https://images.unsplash.com/photo-1578768079052-aa76e52ff62e?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1509942774463-acf339cf87d5?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=900&q=85",
				"/images/hero-essentials.jpg",
			},
			Winter: true,
		},
		{
			Name: "Coats", Slug: "coats", GroupName: "Clothing",
			Desc:      "Italian-inspired wool-blend overcoats, tailored trenches, and architectural longline layers.",
			Image:     "https://images.unsplash.com/photo-1544022613-e87ca75a784a?auto=format&fit=crop&w=900&q=85",
			Sort: 7, Sizes: []string{"S", "M", "L", "XL", "XXL"}, BasePrice: 5400, PriceStep: 350,
			Material: "Brushed Wool-Blend / Viscose Lining",
			Styles:   []string{"Winter", "Formal", "Premium", "Classic", "Tailored", "Modern", "Minimalist", "Contemporary", "Winter", "Premium", "Formal", "Classic"},
			Names: []string{
				"Tailored Single-Breasted Overcoat", "Double-Breasted Milano Peacoat", "Belted Classic Trench Coat",
				"Longline Raglan Duster Coat", "Minimalist Hidden-Placket Mac", "Herringbone Wool Car Coat",
				"Structured Collar Crombie Coat", "Relaxed Boucle Winter Overcoat", "Storm-Shield Technical Trench",
				"Espresso Brushed-Wool Topcoat", "Short-Length Officer Peacoat", "Heavyweight Melton Greatcoat",
			},
			Colors: [][]string{
				{"Charcoal", "Brown", "Black"}, {"Navy", "Black", "Grey"}, {"Beige", "Cream", "Olive"},
				{"Black", "Charcoal", "Beige"}, {"Brown", "Beige", "Black"}, {"Grey", "Charcoal", "Navy"},
				{"Black", "Deep Green", "Brown"}, {"Cream", "Beige", "Charcoal"}, {"Olive", "Black", "Navy"},
				{"Brown", "Burgundy", "Charcoal"}, {"Navy", "Charcoal", "Black"}, {"Black", "Grey", "Maroon"},
			},
			Images: []string{
				"https://images.unsplash.com/photo-1544022613-e87ca75a784a?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1539533113208-f6df8cc8b543?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=900&q=85",
				"/images/hero-winter.jpg",
				"/images/winter-sale-campaign.jpg",
			},
			Winter: true,
		},
		{
			Name: "Pants", Slug: "pants", GroupName: "Bottom Wear",
			Desc:      "Tailored formal trousers, clean tapered chinos, and structured everyday pants.",
			Image:     "https://images.unsplash.com/photo-1473966968600-fa801b869a1a?auto=format&fit=crop&w=900&q=85",
			Sort: 8, Sizes: []string{"30", "32", "34", "36"}, BasePrice: 1750, PriceStep: 120,
			Material: "Cotton Twill / Viscose-Blend Suiting",
			Styles:   []string{"Formal", "Classic", "Casual", "Tailored", "Minimalist", "Modern", "Premium", "Contemporary", "Casual", "Formal", "Relaxed", "Classic"},
			Names: []string{
				"Single-Pleat Tailored Trouser", "Everyday Stretch Twill Chino", "Clean Flat-Front Dress Pant",
				"Side-Tab Gurkha Waist Trouser", "Brushed Cotton Winter Pant", "Tapered Cropped Ankle Chino",
				"Fine Wool-Blend Formal Pant", "Garment-Dyed Utility Trouser", "Minimal Elastic-Back Chino",
				"Double-Pleat Sartorial Trouser", "Structured Gabardine Work Pant", "Textured Herringbone Casual Pant",
			},
			Colors: [][]string{
				{"Black", "Charcoal", "Grey"}, {"Beige", "Navy", "Olive"}, {"Navy", "Black", "Brown"},
				{"Cream", "Beige", "Charcoal"}, {"Brown", "Olive", "Black"}, {"Grey", "Navy", "Beige"},
				{"Charcoal", "Black", "Navy"}, {"Olive", "Brown", "Charcoal"}, {"Beige", "Black", "Grey"},
				{"Cream", "Brown", "Navy"}, {"Deep Green", "Black", "Grey"}, {"Grey", "Charcoal", "Brown"},
			},
			Images: []string{
				"https://images.unsplash.com/photo-1473966968600-fa801b869a1a?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1517445312882-bc9910d016b7?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=900&q=85",
				"/images/hero-essentials.jpg",
			},
			Winter: true,
		},
		{
			Name: "Baggy Pants", Slug: "baggy-pants", GroupName: "Bottom Wear",
			Desc:      "Wide-leg contemporary trousers, heavy twill baggy pants, and relaxed street silhouettes.",
			Image:     "https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=900&q=85",
			Sort: 9, Sizes: []string{"30", "32", "34", "36"}, BasePrice: 2050, PriceStep: 110,
			Material: "100% Heavy Cotton Twill / Washed Denim",
			Styles:   []string{"Oversized", "Streetwear", "Contemporary", "Modern", "Winter", "Casual", "Minimalist", "Relaxed", "Streetwear", "Premium", "Oversized", "Casual"},
			Names: []string{
				"Wide-Leg Heavy Twill Baggy Pant", "Double-Pleat Relaxed Volume Pant", "Washed Black Loose Denim Pant",
				"Parachute Drawcord Wide Trouser", "Utility Carpenter Baggy Pant", "Heavyweight Corduroy Baggy Pant",
				"Balloon-Cut Structured Twill Pant", "Minimalist Drape Wide Chino", "Raw Indigo Loose-Fit Pant",
				"Pleated Wool-Blend Wide Trouser", "Ripstop Wide-Leg Street Cargo", "Vintage-Wash Studio Baggy Pant",
			},
			Colors: [][]string{
				{"Black", "Cream", "Beige"}, {"Charcoal", "Brown", "Olive"}, {"Black", "Grey", "Charcoal"},
				{"Olive", "Beige", "Black"}, {"Brown", "Beige", "Charcoal"}, {"Brown", "Deep Green", "Black"},
				{"Beige", "Cream", "Navy"}, {"Grey", "Charcoal", "Black"}, {"Navy", "Black", "Grey"},
				{"Charcoal", "Brown", "Black"}, {"Olive", "Black", "Grey"}, {"Beige", "Brown", "Cream"},
			},
			Images: []string{
				"https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1517445312882-bc9910d016b7?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1552902865-b72c031ac5ea?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?auto=format&fit=crop&w=900&q=85",
				"/images/hero-outerwear.jpg",
			},
			Winter: true,
		},
		{
			Name: "Shoes", Slug: "shoes", GroupName: "Footwear & Accessories",
			Desc:      "Minimal leather court sneakers, suede loafers, Chelsea boots, and polished dress footwear.",
			Image:     "https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=900&q=85",
			Sort: 10, Sizes: []string{"39", "40", "41", "42", "43", "44"}, BasePrice: 3850, PriceStep: 280,
			Material: "Full-Grain Leather / Brushed Suede",
			Styles:   []string{"Minimalist", "Classic", "Formal", "Modern", "Premium", "Casual", "Winter", "Contemporary", "Streetwear", "Formal", "Classic", "Premium"},
			Names: []string{
				"Minimalist Leather Court Sneaker", "Classic Penny Suede Loafer", "Sleek Leather Chelsea Boot",
				"Low-Profile Runner Knit Sneaker", "Italian Last Oxford Dress Shoe", "Clean Suede Desert Chukka Boot",
				"Pebbled Leather Derby Boot", "Tonal Cupsole High-Top Sneaker", "Chunky Lug-Sole Street Loafer",
				"Double-Monk Strap Dress Shoe", "Tassel Slip-On Driving Loafer", "Polished Leather Cap-Toe Oxford",
			},
			Colors: [][]string{
				{"White", "Black", "Cream"}, {"Brown", "Beige", "Black"}, {"Black", "Brown", "Burgundy"},
				{"Grey", "Black", "White"}, {"Black", "Brown", "Maroon"}, {"Beige", "Brown", "Olive"},
				{"Black", "Brown", "Charcoal"}, {"White", "Black", "Grey"}, {"Black", "Burgundy", "Brown"},
				{"Brown", "Black", "Navy"}, {"Brown", "Beige", "Navy"}, {"Black", "Brown", "Burgundy"},
			},
			Images: []string{
				"https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1614252235316-8c857d38b5f4?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1600269452121-4f2416e55c28?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=900&q=85",
			},
		},
		{
			Name: "Sunglasses", Slug: "sunglasses", GroupName: "Footwear & Accessories",
			Desc:      "Hand-finished acetate and brushed-metal frames fitted with UV400 tinted lenses.",
			Image:     "https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=900&q=85",
			Sort: 11, Sizes: []string{"One Size"}, BasePrice: 1450, PriceStep: 140,
			Material: "Italian-Style Cellulose Acetate / UV400 Lens",
			Styles:   []string{"Classic", "Minimalist", "Modern", "Premium", "Contemporary", "Casual", "Streetwear", "Classic", "Minimalist", "Modern", "Premium", "Contemporary"},
			Names: []string{
				"Rectangular Acetate Sunglasses", "Brushed Metal Aviator Frame", "Sculpted Square Editorial Shades",
				"Classic Round Keyhole Sunglasses", "Slim Geometric Street Frame", "Warm Amber Tortoise Wayfarer",
				"Polarized Rimless Browline Frame", "Oversized Shield Acetate Shades", "Minimalist Oval Wire Sunglasses",
				"Matte Flat-Top Navigator Frame", "Double-Bridge Vintage Aviator", "Heavyweight Beveled Acetate Frame",
			},
			Colors: [][]string{
				{"Black", "Brown", "Cream"}, {"Grey", "Black", "Brown"}, {"Black", "Charcoal", "Beige"},
				{"Brown", "Black", "Olive"}, {"Black", "Grey", "Navy"}, {"Brown", "Beige", "Black"},
				{"Black", "Brown", "Grey"}, {"Charcoal", "Black", "Burgundy"}, {"Brown", "Black", "Cream"},
				{"Black", "Olive", "Brown"}, {"Grey", "Brown", "Black"}, {"Black", "Beige", "Brown"},
			},
			Images: []string{
				"https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1508296695146-257a814070b4?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1577803645773-f96470509666?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1473496169904-658ba7c44d8a?auto=format&fit=crop&w=900&q=85",
			},
		},
		{
			Name: "Jubba", Slug: "jubba", GroupName: "Traditional Wear",
			Desc:      "Graceful full-length Jubbas in fluid matte fabrics with refined concealed plackets.",
			Image:     "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=900&q=85",
			Sort: 12, Sizes: []string{"38", "40", "42", "44"}, BasePrice: 2950, PriceStep: 190,
			Material: "Fine Matte Cotton-Poly Blend",
			Styles:   []string{"Traditional", "Minimalist", "Premium", "Classic", "Contemporary", "Modern", "Formal", "Traditional", "Minimalist", "Premium", "Classic", "Modern"},
			Names: []string{
				"Emirati Minimalist Full Jubba", "Omani Tassel-Collar Classic Jubba", "Matte Concealed-Snap Evening Jubba",
				"Structured Cuff Tailored Jubba", "Breathable Linen-Blend Summer Jubba", "Fine Pinstripe Formal Jubba",
				"Two-Tone Piping Atelier Jubba", "Pure Ivory Occasion Jubba", "Relaxed Everyday Cotton Jubba",
				"Zip-Placket Contemporary Jubba", "Subtle Jacquard Heritage Jubba", "Warm Sand Textured Jubba",
			},
			Colors: [][]string{
				{"White", "Black", "Cream"}, {"Navy", "Beige", "White"}, {"Black", "Charcoal", "Brown"},
				{"Deep Green", "Black", "Navy"}, {"Cream", "Beige", "Grey"}, {"Charcoal", "Navy", "Black"},
				{"Olive", "Cream", "Black"}, {"White", "Cream", "Beige"}, {"Grey", "Navy", "White"},
				{"Black", "Burgundy", "Charcoal"}, {"Maroon", "Black", "Beige"}, {"Beige", "Brown", "Cream"},
			},
			Images: []string{
				"https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1597983073493-88cd35cf93b0?auto=format&fit=crop&w=900&q=85",
				"/images/hero-traditional.jpg",
				"https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&w=900&q=85",
			},
		},
		{
			Name: "Kurta", Slug: "kurta", GroupName: "Traditional Wear",
			Desc:      "Short and mid-length handloom cotton & linen kurtas for effortless casual and festive style.",
			Image:     "https://images.unsplash.com/photo-1597983073493-88cd35cf93b0?auto=format&fit=crop&w=900&q=85",
			Sort: 13, Sizes: []string{"38", "40", "42", "44"}, BasePrice: 1850, PriceStep: 130,
			Material: "Handloom Linen-Cotton Blend",
			Styles:   []string{"Casual", "Traditional", "Minimalist", "Modern", "Contemporary", "Classic", "Premium", "Relaxed", "Casual", "Traditional", "Modern", "Minimalist"},
			Names: []string{
				"Handloom Linen-Blend Short Kurta", "Band-Collar Slub Cotton Kurta", "Minimalist Side-Pocket Kurta",
				"Pleated Yoke Contemporary Kurta", "Textured Khadi Heritage Kurta", "Roll-Sleeve Casual Poplin Kurta",
				"Fine Stripe Atelier Kurta", "Solid Deep-Tone Evening Kurta", "Mandarin-Collar Relaxed Kurta",
				"Tonal Thread-Work Festive Kurta", "Lightweight Summer Chambray Kurta", "Asymmetric Placket Modern Kurta",
			},
			Colors: [][]string{
				{"Beige", "Cream", "Olive"}, {"White", "Navy", "Grey"}, {"Black", "Charcoal", "Cream"},
				{"Deep Green", "Beige", "Black"}, {"Cream", "Brown", "Olive"}, {"Navy", "White", "Beige"},
				{"Grey", "Cream", "Black"}, {"Burgundy", "Maroon", "Black"}, {"Olive", "Cream", "Brown"},
				{"Maroon", "Beige", "Navy"}, {"White", "Grey", "Navy"}, {"Charcoal", "Beige", "Cream"},
			},
			Images: []string{
				"https://images.unsplash.com/photo-1597983073493-88cd35cf93b0?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=900&q=85",
				"/images/hero-traditional.jpg",
				"https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=900&q=85",
			},
		},
		{
			Name: "Shackets", Slug: "shackets", GroupName: "Clothing",
			Desc:      "Heavyweight overshirts and wool-blend shackets built to bridge smart shirts and winter jackets.",
			Image:     "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=900&q=85",
			Sort: 14, Sizes: []string{"S", "M", "L", "XL", "XXL"}, BasePrice: 2950, PriceStep: 190,
			Material: "Brushed Wool-Blend Twill / Heavy Corduroy",
			Styles:   []string{"Winter", "Modern", "Casual", "Streetwear", "Minimalist", "Premium", "Classic", "Contemporary", "Oversized", "Winter", "Premium", "Casual"},
			Names: []string{
				"Wool-Blend Utility Shacket", "Heavyweight Corduroy Overshirt", "Check-Pattern Brushed Shacket",
				"Minimal Zip-Front Work Shacket", "Double-Pocket Canvas Chore Shacket", "Fleece-Lined Winter Overshirt",
				"Structured Twill Military Shacket", "Suede-Feel Belted Overshirt", "Boxy Relaxed Flannel Shacket",
				"Quilted-Interior Melton Shacket", "Herringbone Tailored Overshirt", "Raw Edge Minimalist Shacket",
			},
			Colors: [][]string{
				{"Charcoal", "Beige", "Olive"}, {"Brown", "Cream", "Black"}, {"Maroon", "Brown", "Charcoal"},
				{"Black", "Grey", "Navy"}, {"Olive", "Beige", "Brown"}, {"Navy", "Charcoal", "Cream"},
				{"Olive", "Deep Green", "Black"}, {"Brown", "Beige", "Charcoal"}, {"Grey", "Brown", "Black"},
				{"Deep Green", "Black", "Charcoal"}, {"Charcoal", "Grey", "Beige"}, {"Black", "Cream", "Olive"},
			},
			Images: []string{
				"https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&q=85",
				"https://images.unsplash.com/photo-1544022613-e87ca75a784a?auto=format&fit=crop&w=900&q=85",
				"/images/hero-outerwear.jpg",
				"/images/winter-sale-campaign.jpg",
			},
			Winter: true,
		},
	}

	totalProducts := 0
	for _, bp := range blueprints {
		var catID string
		err := pool.QueryRow(ctx, `
			INSERT INTO categories (name, slug, group_name, description, image_url, sort_order, is_active)
			VALUES ($1,$2,$3,$4,$5,$6,TRUE)
			ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, group_name = EXCLUDED.group_name,
			                                   description = EXCLUDED.description, sort_order = EXCLUDED.sort_order, is_active = TRUE
			RETURNING id
		`, bp.Name, bp.Slug, bp.GroupName, bp.Desc, bp.Image, bp.Sort).Scan(&catID)
		if err != nil {
			log.Fatalf("seed category %s: %v", bp.Slug, err)
		}

		for i, pname := range bp.Names {
			style := bp.Styles[i%len(bp.Styles)]
			slug := slugify(pname)
			sku := fmt.Sprintf("MR420-%s-%02d", strings.ToUpper(strings.ReplaceAll(bp.Slug, "-", ""))[:min(4, len(strings.ReplaceAll(bp.Slug, "-", "")))], i+1)
			regPrice := bp.BasePrice + float64(i)*bp.PriceStep
			var salePrice *float64
			// Genuine structured demo sale only on selected winter/seasonal items (configurable via Admin)
			if bp.Winter && i%3 == 0 {
				sp := regPrice - float64(int(regPrice*0.15)/10)*10
				salePrice = &sp
			}
			shortDesc := fmt.Sprintf("%s %s crafted in %s. Demo catalog entry.", style, strings.ToLower(bp.Name), bp.Material)
			fullDesc := fmt.Sprintf("The %s brings a %s silhouette to the MR RAW420 %s collection. Cut for clean proportion with refined finishing and tailored comfort.", pname, strings.ToLower(style), strings.ToLower(bp.Name))

			campaignSlug := "everyday-essentials"
			if bp.Winter {
				campaignSlug = "winter-collection"
			} else if bp.GroupName == "Traditional Wear" {
				campaignSlug = "traditional-collection"
			}
			var pid string
			err := pool.QueryRow(ctx, `
				INSERT INTO products (
					category_id, campaign_slug, name, slug, sku, brand, short_description, description,
					regular_price, sale_price, status, is_featured, is_new_arrival, is_best_seller,
					material, care_instructions, specifications
				) VALUES ($1,$2,$3,$4,$5,'MR RAW420',$6,$7,$8,$9,'active',$10,$11,$12,$13,'Gentle care recommended. Follow garment label instructions.',$14)
				ON CONFLICT (slug) DO UPDATE SET
					category_id = EXCLUDED.category_id, campaign_slug = EXCLUDED.campaign_slug,
					name = EXCLUDED.name, regular_price = EXCLUDED.regular_price, sale_price = EXCLUDED.sale_price,
					short_description = EXCLUDED.short_description, description = EXCLUDED.description,
					is_featured = EXCLUDED.is_featured, is_new_arrival = EXCLUDED.is_new_arrival,
					is_best_seller = EXCLUDED.is_best_seller, updated_at = NOW()
				RETURNING id
			`, catID, campaignSlug, pname, slug, sku, shortDesc, fullDesc, regPrice, salePrice,
				i < 2, i%2 == 0, i%3 == 1, bp.Material,
				fmt.Sprintf(`{"style":%q,"collection":%q}`, style, campaignSlug),
			).Scan(&pid)
			if err != nil {
				log.Fatalf("seed product %s: %v", slug, err)
			}

			// 5 DISTINCT LABELED IMAGE VIEWS per product (Front, Back, Side, Fabric Detail, Model/Lifestyle)
			colors := bp.Colors[i%len(bp.Colors)]
			viewLabels := []string{"Front View", "Back View", "Side View", "Fabric Detail", "Model View"}
			_, _ = pool.Exec(ctx, `DELETE FROM product_images WHERE product_id = $1`, pid)
			for vi := 0; vi < 5; vi++ {
				imgURL := bp.Images[(i+vi)%len(bp.Images)]
				tagColor := colors[vi%len(colors)]
				_, _ = pool.Exec(ctx, `
					INSERT INTO product_images (product_id, url, alt_text, color, sort_order, is_primary)
					VALUES ($1, $2, $3, $4, $5, $6)
				`, pid, imgURL, fmt.Sprintf("%s — %s (%s)", pname, viewLabels[vi], tagColor), tagColor, vi, vi == 0)
			}

			// Color x Size variants with realistic stock (some low/zero to test disabled states)
			for ci, cName := range colors {
				cSpec, ok := palette[cName]
				if !ok {
					cSpec = colorSpec{Name: cName, Hex: "#0A0A0A"}
				}
				cCode := strings.ToUpper(strings.ReplaceAll(cSpec.Name, " ", ""))
				if len(cCode) > 3 {
					cCode = cCode[:3]
				}
				for si, sz := range bp.Sizes {
					vsku := fmt.Sprintf("%s-%s-%s", sku, cCode, strings.ToUpper(strings.ReplaceAll(sz, " ", "")))
					stock := 8 + ((i + ci*3 + si*2) % 15)
					if si == len(bp.Sizes)-1 && ci == len(colors)-1 && i%4 == 0 {
						stock = 0 // intentionally unavailable variant
					} else if si == len(bp.Sizes)-1 && i%3 == 0 {
						stock = 3 // low-stock alert candidate
					}
					_, _ = pool.Exec(ctx, `
						INSERT INTO product_variants (product_id, sku, size, color, color_hex, stock_quantity, low_stock_threshold, is_active)
						VALUES ($1, $2, $3, $4, $5, $6, 5, TRUE)
						ON CONFLICT (product_id, size, color) DO UPDATE SET color_hex = EXCLUDED.color_hex
					`, pid, vsku, sz, cSpec.Name, cSpec.Hex, stock)
				}
			}
			totalProducts++
		}
	}

	// 4. Refresh Hero & Featured Collection Banners with Italian editorial campaign imagery
	_, _ = pool.Exec(ctx, `DELETE FROM banners`)
	banners := []struct {
		Title, Sub, CTA, CTAHref, CTA2, CTA2Href, Img, Placement string
		Sort                                                     int
	}{
		{"WINTER, REDEFINED.", "Discover contemporary essentials, refined outerwear and elevated everyday style.", "SHOP WINTER COLLECTION", "/winter-collection", "EXPLORE NEW ARRIVALS", "/new-arrivals", "/images/hero-winter.jpg", "hero", 1},
		{"OWN YOUR STYLE.", "Timeless silhouettes, heavyweight cotton essentials, and disciplined tailoring for everyday presence.", "SHOP ESSENTIALS", "/shop?campaign=everyday-essentials", "EXPLORE CATALOGUE", "/shop", "/images/hero-essentials.jpg", "hero", 2},
		{"Layer up.", "Structured shackets, heavyweight fleece hoodies, and relaxed baggy pants crafted for modern streetwear.", "SHOP STREETWEAR", "/categories/jackets", "SHOP SHACKETS", "/categories/shackets", "/images/hero-outerwear.jpg", "hero", 3},
		{"Tradition, refined.", "Minimalist Panjabis, breathable kurtas, and architectural Jubbas tailored for modern occasions.", "SHOP TRADITIONAL", "/categories/panjabi", "EXPLORE COLLECTION", "/shop?group=Traditional+Wear", "/images/hero-traditional.jpg", "hero", 4},
		{"Jackets & Coats", "Architectural wool-blend coats and weather-ready matte shells.", "Shop Outerwear", "/categories/coats", "", "", "https://images.unsplash.com/photo-1544022613-e87ca75a784a?auto=format&fit=crop&w=1000&q=85", "featured_collection", 1},
		{"Hoodies & Shackets", "Heavyweight brushed fleece and structured overshirts.", "Explore Layers", "/categories/shackets", "", "", "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=1000&q=85", "featured_collection", 2},
		{"Traditional Wear", "Panjabi, Kurta, and Jubba in refined warm palettes.", "Shop Traditional", "/categories/panjabi", "", "", "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1000&q=85", "featured_collection", 3},
		{"ELEVATE YOUR WINTER WARDROBE.", "Discover refined layers, contemporary essentials and premium winter styles.", "Shop Winter Collection", "/winter-collection", "", "", "/images/winter-sale-campaign.jpg", "campaign", 1},
	}
	for _, b := range banners {
		_, _ = pool.Exec(ctx, `
			INSERT INTO banners (title, subtitle, cta_label, cta_href, secondary_cta_label, secondary_cta_href, image_url, placement, sort_order, is_active)
			VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,TRUE)
		`, b.Title, b.Sub, b.CTA, b.CTAHref, b.CTA2, b.CTA2Href, b.Img, b.Placement, b.Sort)
	}

	// 4b. Reusable Seasonal Campaigns (configurable in Admin)
	_, _ = pool.Exec(ctx, `
		INSERT INTO campaigns (slug, title, headline, subtitle, badge_label, image_url, cta_label, cta_href, eligible_categories, is_active, sort_order)
		VALUES
			('winter-collection', 'THE WINTER COLLECTION', 'Elevate Your Winter Wardrobe.', 'Refined coats, jackets, hoodies, sweatshirts, shackets, winter shirts, and wide-leg bottoms.', 'Winter 2026', '/images/winter-sale-campaign.jpg', 'Shop Winter Collection', '/winter-collection', ARRAY['jackets','coats','hoodies','sweatshirts','shackets','baggy-pants','shirts','pants'], TRUE, 1),
			('everyday-essentials', 'EVERYDAY ESSENTIALS', 'Own Your Style. Define Your Presence.', 'Heavyweight tees, crisp Oxford shirts, and tailored daily bottoms.', 'Essentials', '/images/hero-essentials.jpg', 'Shop Essentials', '/shop?campaign=everyday-essentials', ARRAY['t-shirts','shirts','pants'], TRUE, 2),
			('traditional-collection', 'TRADITIONAL COLLECTION', 'Heritage, Refined.', 'Contemporary Panjabi, breathable Kurta, and minimalist Jubba designs.', 'Traditional', '/images/hero-traditional.jpg', 'Shop Traditional', '/shop?group=Traditional+Wear', ARRAY['panjabi','kurta','jubba'], TRUE, 3),
			('eid-collection', 'EID COLLECTION', 'Festive Elegance.', 'Configurable campaign slot for seasonal Eid releases (activate in Admin).', 'Seasonal', '/images/hero-traditional.jpg', 'Explore Festive', '/categories/panjabi', ARRAY['panjabi','kurta','jubba'], FALSE, 4)
		ON CONFLICT (slug) DO UPDATE SET
			title = EXCLUDED.title, headline = EXCLUDED.headline, subtitle = EXCLUDED.subtitle,
			image_url = EXCLUDED.image_url, eligible_categories = EXCLUDED.eligible_categories, updated_at = NOW()
	`)

	// 5. Demo Coupons
	_, _ = pool.Exec(ctx, `
		INSERT INTO coupons (code, description, discount_type, discount_value, min_order_amount, max_discount_amount, usage_limit, is_active)
		VALUES
			('RAW10', 'Demo 10% off orders above ৳1,500', 'percentage', 10, 1500, 500, 500, TRUE),
			('WINTER15', 'Demo 15% off winter collection orders above ৳2,500', 'percentage', 15, 2500, 900, 500, TRUE),
			('WELCOME200', 'Demo ৳200 off orders above ৳2,000', 'fixed', 200, 2000, NULL, 500, TRUE)
		ON CONFLICT (code) DO NOTHING
	`)

	fmt.Printf("MR RAW420 seed complete: %d categories, %d unique products, color-tagged images, variants, hero & Winter Sale banners.\n", len(blueprints), totalProducts)
}
