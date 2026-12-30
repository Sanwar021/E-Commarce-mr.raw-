package repositories

import (
	"context"
	"encoding/json"
	"fmt"
	"math"
	"strings"

	"github.com/jackc/pgx/v5/pgxpool"
	"mr-raw420/api/internal/models"
)

type CatalogRepo struct {
	pool *pgxpool.Pool
}

func NewCatalogRepo(pool *pgxpool.Pool) *CatalogRepo {
	return &CatalogRepo{pool: pool}
}

type ProductFilter struct {
	CategorySlug string
	GroupName    string
	CampaignSlug string
	Search       string
	Size         string
	Color        string
	MinPrice     *float64
	MaxPrice     *float64
	InStock      bool
	NewArrival   bool
	BestSeller   bool
	Featured     bool
	OnSale       bool
	IncludeDraft bool
	Sort         string
	Page         int
	PageSize     int
}

func (r *CatalogRepo) ListCategories(ctx context.Context, activeOnly bool) ([]models.Category, error) {
	where := ""
	if activeOnly {
		where = "WHERE c.is_active = TRUE"
	}
	rows, err := r.pool.Query(ctx, fmt.Sprintf(`
		SELECT c.id, c.parent_id, c.name, c.slug, c.group_name, c.description, c.image_url,
		       c.sort_order, c.is_active, c.created_at, c.updated_at,
		       COUNT(p.id) FILTER (WHERE p.deleted_at IS NULL AND p.status = 'active') AS product_count
		FROM categories c
		LEFT JOIN products p ON p.category_id = c.id
		%s
		GROUP BY c.id
		ORDER BY c.sort_order ASC, c.name ASC
	`, where))
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]models.Category, 0)
	for rows.Next() {
		var cat models.Category
		if err := rows.Scan(
			&cat.ID, &cat.ParentID, &cat.Name, &cat.Slug, &cat.GroupName,
			&cat.Description, &cat.ImageURL, &cat.SortOrder, &cat.IsActive,
			&cat.CreatedAt, &cat.UpdatedAt, &cat.ProductCount,
		); err != nil {
			return nil, err
		}
		items = append(items, cat)
	}
	return items, nil
}

func (r *CatalogRepo) GetCategoryBySlug(ctx context.Context, slug string) (*models.Category, error) {
	var cat models.Category
	err := r.pool.QueryRow(ctx, `
		SELECT c.id, c.parent_id, c.name, c.slug, c.group_name, c.description, c.image_url,
		       c.sort_order, c.is_active, c.created_at, c.updated_at,
		       COUNT(p.id) FILTER (WHERE p.deleted_at IS NULL AND p.status = 'active') AS product_count
		FROM categories c
		LEFT JOIN products p ON p.category_id = c.id
		WHERE c.slug = $1
		GROUP BY c.id
	`, slug).Scan(
		&cat.ID, &cat.ParentID, &cat.Name, &cat.Slug, &cat.GroupName,
		&cat.Description, &cat.ImageURL, &cat.SortOrder, &cat.IsActive,
		&cat.CreatedAt, &cat.UpdatedAt, &cat.ProductCount,
	)
	if err != nil {
		return nil, err
	}
	return &cat, nil
}

func (r *CatalogRepo) ListProducts(ctx context.Context, f ProductFilter) (models.PaginatedResponse[models.Product], error) {
	if f.Page < 1 {
		f.Page = 1
	}
	if f.PageSize < 1 || f.PageSize > 60 {
		f.PageSize = 12
	}

	conds := []string{"p.deleted_at IS NULL"}
	args := make([]any, 0)
	addArg := func(v any) string {
		args = append(args, v)
		return fmt.Sprintf("$%d", len(args))
	}

	if !f.IncludeDraft {
		conds = append(conds, "p.status = 'active'")
	}
	if f.CategorySlug != "" {
		conds = append(conds, "c.slug = "+addArg(f.CategorySlug))
	}
	if f.GroupName != "" {
		conds = append(conds, "LOWER(c.group_name) = LOWER("+addArg(f.GroupName)+")")
	}
	if f.CampaignSlug != "" {
		conds = append(conds, "LOWER(p.campaign_slug) = LOWER("+addArg(f.CampaignSlug)+")")
	}
	if f.Search != "" {
		q := "%" + strings.TrimSpace(f.Search) + "%"
		pIdx := addArg(q)
		conds = append(conds, fmt.Sprintf("(p.name ILIKE %s OR p.sku ILIKE %s OR p.short_description ILIKE %s OR p.material ILIKE %s OR c.name ILIKE %s)", pIdx, pIdx, pIdx, pIdx, pIdx))
	}
	if f.MinPrice != nil {
		conds = append(conds, "COALESCE(p.sale_price, p.regular_price) >= "+addArg(*f.MinPrice))
	}
	if f.MaxPrice != nil {
		conds = append(conds, "COALESCE(p.sale_price, p.regular_price) <= "+addArg(*f.MaxPrice))
	}
	if f.NewArrival {
		conds = append(conds, "p.is_new_arrival = TRUE")
	}
	if f.BestSeller {
		conds = append(conds, "p.is_best_seller = TRUE")
	}
	if f.Featured {
		conds = append(conds, "p.is_featured = TRUE")
	}
	if f.OnSale {
		conds = append(conds, "p.sale_price IS NOT NULL AND p.sale_price < p.regular_price")
	}
	if f.Size != "" {
		conds = append(conds, "EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id AND v.is_active = TRUE AND LOWER(v.size) = LOWER("+addArg(f.Size)+"))")
	}
	if f.Color != "" {
		conds = append(conds, "EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id AND v.is_active = TRUE AND LOWER(v.color) = LOWER("+addArg(f.Color)+"))")
	}
	if f.InStock {
		conds = append(conds, "EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id AND v.is_active = TRUE AND v.stock_quantity > 0)")
	}

	whereClause := strings.Join(conds, " AND ")

	var total int
	countSQL := fmt.Sprintf(`SELECT COUNT(*) FROM products p JOIN categories c ON c.id = p.category_id WHERE %s`, whereClause)
	if err := r.pool.QueryRow(ctx, countSQL, args...).Scan(&total); err != nil {
		return models.PaginatedResponse[models.Product]{}, err
	}

	orderBy := "p.created_at DESC"
	switch f.Sort {
	case "price_asc":
		orderBy = "COALESCE(p.sale_price, p.regular_price) ASC, p.created_at DESC"
	case "price_desc":
		orderBy = "COALESCE(p.sale_price, p.regular_price) DESC, p.created_at DESC"
	case "name_asc":
		orderBy = "p.name ASC"
	case "best_selling":
		orderBy = "p.is_best_seller DESC, p.created_at DESC"
	case "newest":
		orderBy = "EXISTS (SELECT 1 FROM product_images pi WHERE pi.product_id = p.id AND pi.is_primary) DESC, p.is_new_arrival DESC, p.created_at DESC, p.slug ASC"
	}

	offset := (f.Page - 1) * f.PageSize
	limitIdx := addArg(f.PageSize)
	offsetIdx := addArg(offset)

	querySQL := fmt.Sprintf(`
		SELECT p.id, p.category_id, c.name, c.slug, c.group_name, p.campaign_slug,
		       p.name, p.slug, p.sku, p.brand, p.short_description, p.description,
		       p.regular_price, p.sale_price, p.status,
		       p.is_featured, p.is_new_arrival, p.is_best_seller,
		       p.material, p.care_instructions, p.specifications,
		       p.seo_title, p.seo_description, p.created_at, p.updated_at,
		       COALESCE((SELECT SUM(v.stock_quantity) FROM product_variants v WHERE v.product_id = p.id AND v.is_active = TRUE), 0),
		       COALESCE((SELECT AVG(rv.rating)::float8 FROM reviews rv WHERE rv.product_id = p.id AND rv.is_approved = TRUE), 0),
		       COALESCE((SELECT COUNT(*) FROM reviews rv WHERE rv.product_id = p.id AND rv.is_approved = TRUE), 0)
		FROM products p
		JOIN categories c ON c.id = p.category_id
		WHERE %s
		ORDER BY %s
		LIMIT %s OFFSET %s
	`, whereClause, orderBy, limitIdx, offsetIdx)

	rows, err := r.pool.Query(ctx, querySQL, args...)
	if err != nil {
		return models.PaginatedResponse[models.Product]{}, err
	}
	defer rows.Close()

	items := make([]models.Product, 0)
	ids := make([]string, 0)
	for rows.Next() {
		var p models.Product
		var specBytes []byte
		if err := rows.Scan(
			&p.ID, &p.CategoryID, &p.CategoryName, &p.CategorySlug, &p.CategoryGroup, &p.CampaignSlug,
			&p.Name, &p.Slug, &p.SKU, &p.Brand, &p.ShortDescription, &p.Description,
			&p.RegularPrice, &p.SalePrice, &p.Status,
			&p.IsFeatured, &p.IsNewArrival, &p.IsBestSeller,
			&p.Material, &p.CareInstructions, &specBytes,
			&p.SEOTitle, &p.SEODescription, &p.CreatedAt, &p.UpdatedAt,
			&p.TotalStock, &p.AvgRating, &p.ReviewCount,
		); err != nil {
			return models.PaginatedResponse[models.Product]{}, err
		}
		_ = json.Unmarshal(specBytes, &p.Specifications)
		if p.Specifications == nil {
			p.Specifications = map[string]any{}
		}
		p.Images = []models.ProductImage{}
		p.Variants = []models.ProductVariant{}
		items = append(items, p)
		ids = append(ids, p.ID)
	}

	if len(ids) > 0 {
		if err := r.hydrateProducts(ctx, items, ids); err != nil {
			return models.PaginatedResponse[models.Product]{}, err
		}
	}

	totalPages := int(math.Ceil(float64(total) / float64(f.PageSize)))
	if totalPages < 1 {
		totalPages = 1
	}

	return models.PaginatedResponse[models.Product]{
		Items:      items,
		Page:       f.Page,
		PageSize:   f.PageSize,
		TotalItems: total,
		TotalPages: totalPages,
	}, nil
}

func (r *CatalogRepo) GetProductBySlug(ctx context.Context, slug string, includeDraft bool) (*models.Product, error) {
	statusCond := "AND p.status = 'active'"
	if includeDraft {
		statusCond = ""
	}
	var p models.Product
	var specBytes []byte
	err := r.pool.QueryRow(ctx, fmt.Sprintf(`
		SELECT p.id, p.category_id, c.name, c.slug, c.group_name, p.campaign_slug,
		       p.name, p.slug, p.sku, p.brand, p.short_description, p.description,
		       p.regular_price, p.sale_price, p.status,
		       p.is_featured, p.is_new_arrival, p.is_best_seller,
		       p.material, p.care_instructions, p.specifications,
		       p.seo_title, p.seo_description, p.created_at, p.updated_at,
		       COALESCE((SELECT SUM(v.stock_quantity) FROM product_variants v WHERE v.product_id = p.id AND v.is_active = TRUE), 0),
		       COALESCE((SELECT AVG(rv.rating)::float8 FROM reviews rv WHERE rv.product_id = p.id AND rv.is_approved = TRUE), 0),
		       COALESCE((SELECT COUNT(*) FROM reviews rv WHERE rv.product_id = p.id AND rv.is_approved = TRUE), 0)
		FROM products p
		JOIN categories c ON c.id = p.category_id
		WHERE p.slug = $1 AND p.deleted_at IS NULL %s
	`, statusCond), slug).Scan(
		&p.ID, &p.CategoryID, &p.CategoryName, &p.CategorySlug, &p.CategoryGroup, &p.CampaignSlug,
		&p.Name, &p.Slug, &p.SKU, &p.Brand, &p.ShortDescription, &p.Description,
		&p.RegularPrice, &p.SalePrice, &p.Status,
		&p.IsFeatured, &p.IsNewArrival, &p.IsBestSeller,
		&p.Material, &p.CareInstructions, &specBytes,
		&p.SEOTitle, &p.SEODescription, &p.CreatedAt, &p.UpdatedAt,
		&p.TotalStock, &p.AvgRating, &p.ReviewCount,
	)
	if err != nil {
		return nil, err
	}
	_ = json.Unmarshal(specBytes, &p.Specifications)
	if p.Specifications == nil {
		p.Specifications = map[string]any{}
	}
	slice := []models.Product{p}
	if err := r.hydrateProducts(ctx, slice, []string{p.ID}); err != nil {
		return nil, err
	}
	return &slice[0], nil
}

func (r *CatalogRepo) GetProductByID(ctx context.Context, id string) (*models.Product, error) {
	var slug string
	err := r.pool.QueryRow(ctx, `SELECT slug FROM products WHERE id = $1 AND deleted_at IS NULL`, id).Scan(&slug)
	if err != nil {
		return nil, err
	}
	return r.GetProductBySlug(ctx, slug, true)
}

func (r *CatalogRepo) hydrateProducts(ctx context.Context, items []models.Product, ids []string) error {
	idxByID := make(map[string]int, len(items))
	for i := range items {
		idxByID[items[i].ID] = i
	}

	imgRows, err := r.pool.Query(ctx, `
		SELECT id, product_id, url, alt_text, color, sort_order, is_primary
		FROM product_images
		WHERE product_id = ANY($1::uuid[])
		ORDER BY is_primary DESC, sort_order ASC
	`, ids)
	if err != nil {
		return err
	}
	defer imgRows.Close()
	for imgRows.Next() {
		var img models.ProductImage
		if err := imgRows.Scan(&img.ID, &img.ProductID, &img.URL, &img.AltText, &img.Color, &img.SortOrder, &img.IsPrimary); err != nil {
			return err
		}
		if idx, ok := idxByID[img.ProductID]; ok {
			items[idx].Images = append(items[idx].Images, img)
		}
	}

	varRows, err := r.pool.Query(ctx, `
		SELECT id, product_id, sku, size, color, color_hex, price_override,
		       stock_quantity, low_stock_threshold, is_active
		FROM product_variants
		WHERE product_id = ANY($1::uuid[])
		ORDER BY created_at ASC, size ASC, color ASC
	`, ids)
	if err != nil {
		return err
	}
	defer varRows.Close()
	for varRows.Next() {
		var v models.ProductVariant
		if err := varRows.Scan(&v.ID, &v.ProductID, &v.SKU, &v.Size, &v.Color, &v.ColorHex, &v.PriceOverride, &v.StockQuantity, &v.LowStockThreshold, &v.IsActive); err != nil {
			return err
		}
		if idx, ok := idxByID[v.ProductID]; ok {
			items[idx].Variants = append(items[idx].Variants, v)
		}
	}
	return nil
}

func (r *CatalogRepo) GetRelatedProducts(ctx context.Context, productID, categoryID string, limit int) ([]models.Product, error) {
	if limit <= 0 {
		limit = 4
	}
	rows, err := r.pool.Query(ctx, `
		SELECT p.id, p.category_id, c.name, c.slug, c.group_name,
		       p.name, p.slug, p.sku, p.brand, p.short_description, p.description,
		       p.regular_price, p.sale_price, p.status,
		       p.is_featured, p.is_new_arrival, p.is_best_seller,
		       p.material, p.care_instructions, p.specifications,
		       p.seo_title, p.seo_description, p.created_at, p.updated_at,
		       COALESCE((SELECT SUM(v.stock_quantity) FROM product_variants v WHERE v.product_id = p.id AND v.is_active = TRUE), 0),
		       0::float8, 0
		FROM products p
		JOIN categories c ON c.id = p.category_id
		WHERE p.deleted_at IS NULL AND p.status = 'active' AND p.id <> $1
		ORDER BY (p.category_id = $2) DESC, p.is_best_seller DESC, p.created_at DESC
		LIMIT $3
	`, productID, categoryID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]models.Product, 0)
	ids := make([]string, 0)
	for rows.Next() {
		var p models.Product
		var specBytes []byte
		if err := rows.Scan(
			&p.ID, &p.CategoryID, &p.CategoryName, &p.CategorySlug, &p.CategoryGroup,
			&p.Name, &p.Slug, &p.SKU, &p.Brand, &p.ShortDescription, &p.Description,
			&p.RegularPrice, &p.SalePrice, &p.Status,
			&p.IsFeatured, &p.IsNewArrival, &p.IsBestSeller,
			&p.Material, &p.CareInstructions, &specBytes,
			&p.SEOTitle, &p.SEODescription, &p.CreatedAt, &p.UpdatedAt,
			&p.TotalStock, &p.AvgRating, &p.ReviewCount,
		); err != nil {
			return nil, err
		}
		_ = json.Unmarshal(specBytes, &p.Specifications)
		items = append(items, p)
		ids = append(ids, p.ID)
	}
	if len(ids) > 0 {
		_ = r.hydrateProducts(ctx, items, ids)
	}
	return items, nil
}
