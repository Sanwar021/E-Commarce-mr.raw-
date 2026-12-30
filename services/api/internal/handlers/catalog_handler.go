package handlers

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgxpool"
	"mr-raw420/api/internal/middleware"
	"mr-raw420/api/internal/models"
	"mr-raw420/api/internal/repositories"
	"mr-raw420/api/internal/validators"
)

type CatalogHandler struct {
	pool *pgxpool.Pool
	repo *repositories.CatalogRepo
}

func NewCatalogHandler(pool *pgxpool.Pool, repo *repositories.CatalogRepo) *CatalogHandler {
	return &CatalogHandler{pool: pool, repo: repo}
}

func (h *CatalogHandler) ListCategories(c *gin.Context) {
	items, err := h.repo.ListCategories(c.Request.Context(), true)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load categories"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"items": items})
}

func (h *CatalogHandler) GetCategory(c *gin.Context) {
	cat, err := h.repo.GetCategoryBySlug(c.Request.Context(), c.Param("slug"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Category not found"})
		return
	}
	c.JSON(http.StatusOK, cat)
}

func (h *CatalogHandler) ListProducts(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	pageSize, _ := strconv.Atoi(c.DefaultQuery("pageSize", "12"))

	var minP, maxP *float64
	if s := c.Query("minPrice"); s != "" {
		if v, err := strconv.ParseFloat(s, 64); err == nil {
			minP = &v
		}
	}
	if s := c.Query("maxPrice"); s != "" {
		if v, err := strconv.ParseFloat(s, 64); err == nil {
			maxP = &v
		}
	}

	filter := repositories.ProductFilter{
		CategorySlug: c.Query("category"),
		GroupName:    c.Query("group"),
		CampaignSlug: c.Query("campaign"),
		Search:       c.Query("q"),
		Size:         c.Query("size"),
		Color:        c.Query("color"),
		MinPrice:     minP,
		MaxPrice:     maxP,
		InStock:      c.Query("inStock") == "true",
		NewArrival:   c.Query("newArrival") == "true",
		BestSeller:   c.Query("bestSeller") == "true",
		Featured:     c.Query("featured") == "true",
		OnSale:       c.Query("sale") == "true",
		Sort:         c.Query("sort"),
		Page:         page,
		PageSize:     pageSize,
	}

	res, err := h.repo.ListProducts(c.Request.Context(), filter)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load products"})
		return
	}
	c.JSON(http.StatusOK, res)
}

func (h *CatalogHandler) GetProduct(c *gin.Context) {
	slug := c.Param("slug")
	p, err := h.repo.GetProductBySlug(c.Request.Context(), slug, false)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Product not found"})
		return
	}
	related, _ := h.repo.GetRelatedProducts(c.Request.Context(), p.ID, p.CategoryID, 4)

	reviews := make([]models.Review, 0)
	rows, err := h.pool.Query(c.Request.Context(), `
		SELECT r.id, r.product_id, r.user_id, u.full_name, r.order_id, r.rating, r.title, r.comment,
		       r.is_verified_purchase, r.is_approved, r.created_at
		FROM reviews r
		JOIN users u ON u.id = r.user_id
		WHERE r.product_id = $1 AND r.is_approved = TRUE
		ORDER BY r.created_at DESC
	`, p.ID)
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var rv models.Review
			if rows.Scan(&rv.ID, &rv.ProductID, &rv.UserID, &rv.UserName, &rv.OrderID, &rv.Rating, &rv.Title, &rv.Comment, &rv.IsVerifiedPurchase, &rv.IsApproved, &rv.CreatedAt) == nil {
				reviews = append(reviews, rv)
			}
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"product": p,
		"related": related,
		"reviews": reviews,
	})
}

func (h *CatalogHandler) SearchSuggestions(c *gin.Context) {
	q := strings.TrimSpace(c.Query("q"))
	if len(q) < 2 {
		c.JSON(http.StatusOK, gin.H{"items": []any{}})
		return
	}
	res, err := h.repo.ListProducts(c.Request.Context(), repositories.ProductFilter{
		Search:   q,
		Page:     1,
		PageSize: 6,
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Search failed"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"items": res.Items})
}

func (h *CatalogHandler) ListBanners(c *gin.Context) {
	placement := c.Query("placement")
	query := `
		SELECT id, title, subtitle, cta_label, cta_href, secondary_cta_label, secondary_cta_href,
		       image_url, placement, sort_order, is_active, created_at
		FROM banners WHERE is_active = TRUE
	`
	args := []any{}
	if placement != "" {
		query += " AND placement = $1"
		args = append(args, placement)
	}
	query += " ORDER BY sort_order ASC, created_at DESC"

	rows, err := h.pool.Query(c.Request.Context(), query, args...)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load banners"})
		return
	}
	defer rows.Close()

	items := make([]models.Banner, 0)
	for rows.Next() {
		var b models.Banner
		if rows.Scan(&b.ID, &b.Title, &b.Subtitle, &b.CTALabel, &b.CTAHref, &b.SecondaryCTALabel, &b.SecondaryCTAHref, &b.ImageURL, &b.Placement, &b.SortOrder, &b.IsActive, &b.CreatedAt) == nil {
			items = append(items, b)
		}
	}
	c.JSON(http.StatusOK, gin.H{"items": items})
}

func (h *CatalogHandler) ListCampaigns(c *gin.Context) {
	rows, err := h.pool.Query(c.Request.Context(), `
		SELECT id, slug, title, headline, subtitle, badge_label, image_url, cta_label, cta_href,
		       discount_percent, eligible_categories, starts_at, ends_at, is_active, sort_order, created_at
		FROM campaigns
		WHERE is_active = TRUE
		  AND (starts_at IS NULL OR starts_at <= NOW())
		  AND (ends_at IS NULL OR ends_at >= NOW())
		ORDER BY sort_order ASC, created_at DESC
	`)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load campaigns"})
		return
	}
	defer rows.Close()
	items := make([]models.Campaign, 0)
	for rows.Next() {
		var cp models.Campaign
		if rows.Scan(&cp.ID, &cp.Slug, &cp.Title, &cp.Headline, &cp.Subtitle, &cp.BadgeLabel, &cp.ImageURL, &cp.CTALabel, &cp.CTAHref, &cp.DiscountPercent, &cp.EligibleCategories, &cp.StartsAt, &cp.EndsAt, &cp.IsActive, &cp.SortOrder, &cp.CreatedAt) == nil {
			items = append(items, cp)
		}
	}
	c.JSON(http.StatusOK, gin.H{"items": items})
}

func (h *CatalogHandler) GetCampaign(c *gin.Context) {
	slug := c.Param("slug")
	var cp models.Campaign
	err := h.pool.QueryRow(c.Request.Context(), `
		SELECT id, slug, title, headline, subtitle, badge_label, image_url, cta_label, cta_href,
		       discount_percent, eligible_categories, starts_at, ends_at, is_active, sort_order, created_at
		FROM campaigns WHERE slug = $1 AND is_active = TRUE
	`, slug).Scan(&cp.ID, &cp.Slug, &cp.Title, &cp.Headline, &cp.Subtitle, &cp.BadgeLabel, &cp.ImageURL, &cp.CTALabel, &cp.CTAHref, &cp.DiscountPercent, &cp.EligibleCategories, &cp.StartsAt, &cp.EndsAt, &cp.IsActive, &cp.SortOrder, &cp.CreatedAt)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Campaign not found"})
		return
	}
	c.JSON(http.StatusOK, cp)
}

func (h *CatalogHandler) GetPublicSettings(c *gin.Context) {
	rows, err := h.pool.Query(c.Request.Context(), `SELECT key, value FROM store_settings`)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load settings"})
		return
	}
	defer rows.Close()

	settings := map[string]any{}
	for rows.Next() {
		var k string
		var raw []byte
		if rows.Scan(&k, &raw) == nil {
			var v any
			if json.Unmarshal(raw, &v) == nil {
				settings[k] = v
			}
		}
	}
	c.JSON(http.StatusOK, settings)
}

func (h *CatalogHandler) SubscribeNewsletter(c *gin.Context) {
	var req struct {
		Email string `json:"email"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || !validators.IsValidEmail(req.Email) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Please enter a valid email address"})
		return
	}
	email := strings.ToLower(strings.TrimSpace(req.Email))
	_, err := h.pool.Exec(c.Request.Context(), `
		INSERT INTO newsletter_subscribers (email) VALUES ($1)
		ON CONFLICT (email) DO UPDATE SET is_active = TRUE
	`, email)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to subscribe"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"message": "Thank you for subscribing to MR RAW420."})
}

func (h *CatalogHandler) CreateReview(c *gin.Context) {
	u := middleware.GetCurrentUser(c)
	productID := c.Param("id")
	if !validators.IsValidUUID(productID) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid product ID"})
		return
	}
	var req struct {
		Rating  int    `json:"rating"`
		Title   string `json:"title"`
		Comment string `json:"comment"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid review data"})
		return
	}
	if req.Rating < 1 || req.Rating > 5 || len(strings.TrimSpace(req.Comment)) < 5 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Rating (1–5) and a comment (min 5 chars) are required"})
		return
	}

	var orderID *string
	var oid string
	err := h.pool.QueryRow(c.Request.Context(), `
		SELECT o.id FROM orders o
		JOIN order_items oi ON oi.order_id = o.id
		WHERE o.user_id = $1 AND oi.product_id = $2 AND o.order_status IN ('delivered', 'confirmed', 'shipped', 'processing')
		LIMIT 1
	`, u.ID, productID).Scan(&oid)
	isVerified := err == nil
	if isVerified {
		orderID = &oid
	}

	var rv models.Review
	err = h.pool.QueryRow(c.Request.Context(), `
		INSERT INTO reviews (product_id, user_id, order_id, rating, title, comment, is_verified_purchase, is_approved)
		VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)
		ON CONFLICT (product_id, user_id)
		DO UPDATE SET rating = EXCLUDED.rating, title = EXCLUDED.title, comment = EXCLUDED.comment, updated_at = NOW()
		RETURNING id, product_id, user_id, order_id, rating, title, comment, is_verified_purchase, is_approved, created_at
	`, productID, u.ID, orderID, req.Rating, strings.TrimSpace(req.Title), strings.TrimSpace(req.Comment), isVerified).Scan(
		&rv.ID, &rv.ProductID, &rv.UserID, &rv.OrderID, &rv.Rating, &rv.Title, &rv.Comment, &rv.IsVerifiedPurchase, &rv.IsApproved, &rv.CreatedAt,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to submit review"})
		return
	}
	rv.UserName = u.FullName
	c.JSON(http.StatusCreated, rv)
}
