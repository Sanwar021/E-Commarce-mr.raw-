package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgxpool"
	"mr-raw420/api/internal/config"
	"mr-raw420/api/internal/middleware"
	"mr-raw420/api/internal/models"
	"mr-raw420/api/internal/repositories"
	"mr-raw420/api/internal/storage"
	"mr-raw420/api/internal/validators"
)

type AdminHandler struct {
	pool        *pgxpool.Pool
	cfg         *config.Config
	catalogRepo *repositories.CatalogRepo
	orderRepo   *repositories.OrderRepo
	storage     storage.Storage
}

func NewAdminHandler(pool *pgxpool.Pool, cfg *config.Config, catalogRepo *repositories.CatalogRepo, orderRepo *repositories.OrderRepo, store storage.Storage) *AdminHandler {
	return &AdminHandler{pool: pool, cfg: cfg, catalogRepo: catalogRepo, orderRepo: orderRepo, storage: store}
}

func (h *AdminHandler) logAudit(c *gin.Context, action, resourceType, resourceID string, details any) {
	u := middleware.GetCurrentUser(c)
	var uid *string
	if u != nil {
		id := u.ID
		uid = &id
	}
	raw, _ := json.Marshal(details)
	_, _ = h.pool.Exec(c.Request.Context(), `
		INSERT INTO admin_audit_logs (user_id, action, resource_type, resource_id, details, ip_address)
		VALUES ($1, $2, $3, $4, $5, $6)
	`, uid, action, resourceType, resourceID, raw, c.ClientIP())
}

func (h *AdminHandler) Dashboard(c *gin.Context) {
	ctx := c.Request.Context()
	var stats models.DashboardStats
	_ = h.pool.QueryRow(ctx, `SELECT COALESCE(SUM(total_amount), 0) FROM orders WHERE order_status NOT IN ('cancelled', 'returned')`).Scan(&stats.TotalRevenue)
	_ = h.pool.QueryRow(ctx, `SELECT COUNT(*) FROM orders`).Scan(&stats.TotalOrders)
	_ = h.pool.QueryRow(ctx, `SELECT COUNT(*) FROM orders WHERE order_status = 'pending'`).Scan(&stats.PendingOrders)
	_ = h.pool.QueryRow(ctx, `SELECT COUNT(*) FROM orders WHERE order_status = 'delivered'`).Scan(&stats.DeliveredOrders)
	_ = h.pool.QueryRow(ctx, `SELECT COUNT(*) FROM users u WHERE EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = u.id AND r.name = 'customer')`).Scan(&stats.TotalCustomers)
	_ = h.pool.QueryRow(ctx, `SELECT COUNT(*) FROM products WHERE deleted_at IS NULL`).Scan(&stats.TotalProducts)
	_ = h.pool.QueryRow(ctx, `SELECT COUNT(*) FROM product_variants WHERE is_active = TRUE AND stock_quantity <= low_stock_threshold`).Scan(&stats.LowStockCount)
	_ = h.pool.QueryRow(ctx, `SELECT COUNT(*) FROM campaigns WHERE is_active = TRUE`).Scan(&stats.ActiveCampaigns)

	stats.RecentActivity = make([]models.AuditLogEntry, 0)
	if caller := middleware.GetCurrentUser(c); caller != nil && validators.HasAnyRole(caller.Roles, "super_admin", "admin") {
		_ = h.pool.QueryRow(ctx, `SELECT COUNT(*) FROM admin_audit_logs`).Scan(&stats.TotalAuditLogs)
		if aRows, err := h.pool.Query(ctx, `
			SELECT a.id, COALESCE(u.email, 'system'), a.action, a.resource_type, a.resource_id, a.details, a.ip_address, a.created_at
			FROM admin_audit_logs a
			LEFT JOIN users u ON u.id = a.user_id
			ORDER BY a.created_at DESC LIMIT 10
		`); err == nil {
			defer aRows.Close()
			for aRows.Next() {
				var r models.AuditLogEntry
				var raw []byte
				if aRows.Scan(&r.ID, &r.ActorEmail, &r.Action, &r.ResourceType, &r.ResourceID, &raw, &r.IPAddress, &r.CreatedAt) == nil {
					_ = json.Unmarshal(raw, &r.Details)
					stats.RecentActivity = append(stats.RecentActivity, r)
				}
			}
		}
	}

	stats.RecentOrders = make([]models.Order, 0)
	if oRows, err := h.pool.Query(ctx, `
		SELECT id, order_number, customer_name, customer_phone, district, total_amount, payment_method, payment_status, order_status, created_at
		FROM orders ORDER BY created_at DESC LIMIT 8
	`); err == nil {
		defer oRows.Close()
		for oRows.Next() {
			var o models.Order
			if oRows.Scan(&o.ID, &o.OrderNumber, &o.CustomerName, &o.CustomerPhone, &o.District, &o.TotalAmount, &o.PaymentMethod, &o.PaymentStatus, &o.OrderStatus, &o.CreatedAt) == nil {
				stats.RecentOrders = append(stats.RecentOrders, o)
			}
		}
	}

	stats.LowStockItems = make([]models.LowStockItem, 0)
	if lRows, err := h.pool.Query(ctx, `
		SELECT v.id, p.id, p.name, v.sku, v.size, v.color, v.stock_quantity, v.low_stock_threshold
		FROM product_variants v
		JOIN products p ON p.id = v.product_id
		WHERE v.is_active = TRUE AND p.deleted_at IS NULL AND v.stock_quantity <= v.low_stock_threshold
		ORDER BY v.stock_quantity ASC LIMIT 10
	`); err == nil {
		defer lRows.Close()
		for lRows.Next() {
			var it models.LowStockItem
			if lRows.Scan(&it.VariantID, &it.ProductID, &it.ProductName, &it.SKU, &it.Size, &it.Color, &it.StockQuantity, &it.Threshold) == nil {
				stats.LowStockItems = append(stats.LowStockItems, it)
			}
		}
	}

	stats.TopProducts = make([]models.TopProductStat, 0)
	if tRows, err := h.pool.Query(ctx, `
		SELECT COALESCE(oi.product_id::text, ''), oi.product_name, SUM(oi.quantity), SUM(oi.line_total)
		FROM order_items oi
		JOIN orders o ON o.id = oi.order_id
		WHERE o.order_status NOT IN ('cancelled', 'returned')
		GROUP BY oi.product_id, oi.product_name
		ORDER BY SUM(oi.line_total) DESC LIMIT 6
	`); err == nil {
		defer tRows.Close()
		for tRows.Next() {
			var t models.TopProductStat
			if tRows.Scan(&t.ProductID, &t.ProductName, &t.UnitsSold, &t.Revenue) == nil {
				stats.TopProducts = append(stats.TopProducts, t)
			}
		}
	}

	stats.SalesByDay = make([]models.DailySaleStat, 0)
	if dRows, err := h.pool.Query(ctx, `
		SELECT TO_CHAR(d::date, 'YYYY-MM-DD') AS day,
		       COUNT(o.id) AS orders,
		       COALESCE(SUM(o.total_amount) FILTER (WHERE o.order_status NOT IN ('cancelled', 'returned')), 0) AS revenue
		FROM generate_series(CURRENT_DATE - INTERVAL '13 days', CURRENT_DATE, INTERVAL '1 day') AS d
		LEFT JOIN orders o ON o.created_at::date = d::date
		GROUP BY d::date
		ORDER BY d::date ASC
	`); err == nil {
		defer dRows.Close()
		for dRows.Next() {
			var ds models.DailySaleStat
			if dRows.Scan(&ds.Date, &ds.Orders, &ds.Revenue) == nil {
				stats.SalesByDay = append(stats.SalesByDay, ds)
			}
		}
	}

	c.JSON(http.StatusOK, stats)
}

func (h *AdminHandler) UploadImage(c *gin.Context) {
	fh, err := c.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "No image file provided"})
		return
	}
	url, err := h.storage.Save(fh, h.cfg.MaxUploadBytes)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	h.logAudit(c, "media.upload", "media", "", gin.H{"url": url, "filename": fh.Filename, "size": fh.Size})
	c.JSON(http.StatusCreated, gin.H{"url": url})
}

func (h *AdminHandler) ListProducts(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	pageSize, _ := strconv.Atoi(c.DefaultQuery("pageSize", "20"))
	res, err := h.catalogRepo.ListProducts(c.Request.Context(), repositories.ProductFilter{
		Search:       c.Query("q"),
		CategorySlug: c.Query("category"),
		CampaignSlug: c.Query("campaign"),
		IncludeDraft: true,
		Page:         page,
		PageSize:     pageSize,
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load products"})
		return
	}
	c.JSON(http.StatusOK, res)
}

type productPayload struct {
	CategoryID       string   `json:"categoryId"`
	CampaignSlug     string   `json:"campaignSlug"`
	Name             string   `json:"name"`
	Slug             string   `json:"slug"`
	SKU              string   `json:"sku"`
	Brand            string   `json:"brand"`
	ShortDescription string   `json:"shortDescription"`
	Description      string   `json:"description"`
	RegularPrice     float64  `json:"regularPrice"`
	SalePrice        *float64 `json:"salePrice"`
	Status           string   `json:"status"`
	IsFeatured       bool     `json:"isFeatured"`
	IsNewArrival     bool     `json:"isNewArrival"`
	IsBestSeller     bool     `json:"isBestSeller"`
	Material         string   `json:"material"`
	CareInstructions string   `json:"careInstructions"`
	Images           []struct {
		URL       string `json:"url"`
		AltText   string `json:"altText"`
		Color     string `json:"color"`
		IsPrimary bool   `json:"isPrimary"`
	} `json:"images"`
	Variants []struct {
		ID            string   `json:"id"`
		SKU           string   `json:"sku"`
		Size          string   `json:"size"`
		Color         string   `json:"color"`
		ColorHex      string   `json:"colorHex"`
		PriceOverride *float64 `json:"priceOverride"`
		StockQuantity int      `json:"stockQuantity"`
		IsActive      bool     `json:"isActive"`
	} `json:"variants"`
}

func (h *AdminHandler) CreateProduct(c *gin.Context) {
	var req productPayload
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid product payload"})
		return
	}
	if !validators.IsValidUUID(req.CategoryID) || strings.TrimSpace(req.Name) == "" || req.RegularPrice < 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Category, name, and valid price are required"})
		return
	}
	if req.Slug == "" {
		req.Slug = validators.Slugify(req.Name)
	}
	if req.SKU == "" {
		req.SKU = "MR420-" + strings.ToUpper(fmt.Sprintf("%d", time.Now().Unix()%100000))
	}
	if req.Brand == "" {
		req.Brand = "MR RAW420"
	}
	if req.Status == "" {
		req.Status = "active"
	}

	tx, err := h.pool.Begin(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Database error"})
		return
	}
	defer func() { _ = tx.Rollback(c.Request.Context()) }()

	var productID string
	err = tx.QueryRow(c.Request.Context(), `
		INSERT INTO products (
			category_id, campaign_slug, name, slug, sku, brand, short_description, description,
			regular_price, sale_price, status, is_featured, is_new_arrival, is_best_seller,
			material, care_instructions
		) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
		RETURNING id
	`, req.CategoryID, strings.TrimSpace(req.CampaignSlug), strings.TrimSpace(req.Name), req.Slug, strings.ToUpper(strings.TrimSpace(req.SKU)),
		req.Brand, req.ShortDescription, req.Description, req.RegularPrice, req.SalePrice,
		req.Status, req.IsFeatured, req.IsNewArrival, req.IsBestSeller, req.Material, req.CareInstructions,
	).Scan(&productID)
	if err != nil {
		c.JSON(http.StatusConflict, gin.H{"error": "Failed to create product (slug or SKU may already exist)"})
		return
	}

	for i, img := range req.Images {
		if strings.TrimSpace(img.URL) == "" {
			continue
		}
		if !validators.IsSafeURL(img.URL) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid image URL scheme"})
			return
		}
		_, _ = tx.Exec(c.Request.Context(), `
			INSERT INTO product_images (product_id, url, alt_text, color, sort_order, is_primary)
			VALUES ($1, $2, $3, $4, $5, $6)
		`, productID, img.URL, img.AltText, img.Color, i, i == 0 || img.IsPrimary)
	}

	for i, v := range req.Variants {
		sku := strings.TrimSpace(v.SKU)
		if sku == "" {
			sku = fmt.Sprintf("%s-%s-%d", req.SKU, validators.Slugify(v.Size), i+1)
		}
		colorHex := v.ColorHex
		if colorHex == "" {
			colorHex = "#0A0A0A"
		}
		if v.StockQuantity < 0 {
			v.StockQuantity = 0
		}
		_, err = tx.Exec(c.Request.Context(), `
			INSERT INTO product_variants (product_id, sku, size, color, color_hex, price_override, stock_quantity, is_active)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
		`, productID, strings.ToUpper(sku), v.Size, v.Color, colorHex, v.PriceOverride, v.StockQuantity, v.IsActive)
		if err != nil {
			c.JSON(http.StatusConflict, gin.H{"error": "Duplicate variant SKU or size/color combination"})
			return
		}
	}

	if err := tx.Commit(c.Request.Context()); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to save product"})
		return
	}
	h.logAudit(c, "product.create", "product", productID, gin.H{"name": req.Name, "sku": req.SKU})
	p, _ := h.catalogRepo.GetProductByID(c.Request.Context(), productID)
	c.JSON(http.StatusCreated, p)
}

func (h *AdminHandler) UpdateProduct(c *gin.Context) {
	id := c.Param("id")
	if !validators.IsValidUUID(id) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid product ID"})
		return
	}
	var req productPayload
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid payload"})
		return
	}

	tx, err := h.pool.Begin(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Database error"})
		return
	}
	defer func() { _ = tx.Rollback(c.Request.Context()) }()

	_, err = tx.Exec(c.Request.Context(), `
		UPDATE products SET
			category_id = $1, campaign_slug = $2, name = $3, short_description = $4, description = $5,
			regular_price = $6, sale_price = $7, status = $8,
			is_featured = $9, is_new_arrival = $10, is_best_seller = $11,
			material = $12, care_instructions = $13, updated_at = NOW()
		WHERE id = $14 AND deleted_at IS NULL
	`, req.CategoryID, strings.TrimSpace(req.CampaignSlug), strings.TrimSpace(req.Name), req.ShortDescription, req.Description,
		req.RegularPrice, req.SalePrice, req.Status,
		req.IsFeatured, req.IsNewArrival, req.IsBestSeller,
		req.Material, req.CareInstructions, id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Failed to update product"})
		return
	}

	if req.Images != nil {
		_, _ = tx.Exec(c.Request.Context(), `DELETE FROM product_images WHERE product_id = $1`, id)
		for i, img := range req.Images {
			if strings.TrimSpace(img.URL) == "" {
				continue
			}
			if !validators.IsSafeURL(img.URL) {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid image URL scheme"})
				return
			}
			_, _ = tx.Exec(c.Request.Context(), `
				INSERT INTO product_images (product_id, url, alt_text, color, sort_order, is_primary)
				VALUES ($1, $2, $3, $4, $5, $6)
			`, id, img.URL, img.AltText, img.Color, i, i == 0 || img.IsPrimary)
		}
	}

	if err := tx.Commit(c.Request.Context()); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to commit update"})
		return
	}
	h.logAudit(c, "product.update", "product", id, gin.H{"name": req.Name})
	p, _ := h.catalogRepo.GetProductByID(c.Request.Context(), id)
	c.JSON(http.StatusOK, p)
}

func (h *AdminHandler) DeleteProduct(c *gin.Context) {
	id := c.Param("id")
	if !validators.IsValidUUID(id) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid product ID"})
		return
	}
	_, err := h.pool.Exec(c.Request.Context(), `UPDATE products SET deleted_at = NOW(), status = 'archived' WHERE id = $1`, id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to archive product"})
		return
	}
	h.logAudit(c, "product.archive", "product", id, nil)
	c.JSON(http.StatusOK, gin.H{"archived": true})
}

func (h *AdminHandler) ListCategories(c *gin.Context) {
	items, err := h.catalogRepo.ListCategories(c.Request.Context(), false)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load categories"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"items": items})
}

func (h *AdminHandler) CreateCategory(c *gin.Context) {
	var req struct {
		Name        string `json:"name"`
		Slug        string `json:"slug"`
		GroupName   string `json:"groupName"`
		Description string `json:"description"`
		ImageURL    string `json:"imageUrl"`
		SortOrder   int    `json:"sortOrder"`
		IsActive    bool   `json:"isActive"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || strings.TrimSpace(req.Name) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Category name is required"})
		return
	}
	if !validators.IsSafeURL(req.ImageURL) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid category image URL"})
		return
	}
	if req.Slug == "" {
		req.Slug = validators.Slugify(req.Name)
	}
	if req.GroupName == "" {
		req.GroupName = "Clothing"
	}
	var cat models.Category
	err := h.pool.QueryRow(c.Request.Context(), `
		INSERT INTO categories (name, slug, group_name, description, image_url, sort_order, is_active)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
		RETURNING id, parent_id, name, slug, group_name, description, image_url, sort_order, is_active, created_at, updated_at
	`, strings.TrimSpace(req.Name), req.Slug, req.GroupName, req.Description, req.ImageURL, req.SortOrder, req.IsActive).Scan(
		&cat.ID, &cat.ParentID, &cat.Name, &cat.Slug, &cat.GroupName, &cat.Description, &cat.ImageURL, &cat.SortOrder, &cat.IsActive, &cat.CreatedAt, &cat.UpdatedAt,
	)
	if err != nil {
		c.JSON(http.StatusConflict, gin.H{"error": "Category slug already exists"})
		return
	}
	h.logAudit(c, "category.create", "category", cat.ID, gin.H{"name": cat.Name})
	c.JSON(http.StatusCreated, cat)
}

func (h *AdminHandler) UpdateCategory(c *gin.Context) {
	id := c.Param("id")
	if !validators.IsValidUUID(id) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid category ID"})
		return
	}
	var req struct {
		Name        string `json:"name"`
		GroupName   string `json:"groupName"`
		Description string `json:"description"`
		ImageURL    string `json:"imageUrl"`
		SortOrder   int    `json:"sortOrder"`
		IsActive    bool   `json:"isActive"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid payload"})
		return
	}
	if !validators.IsSafeURL(req.ImageURL) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid category image URL"})
		return
	}
	_, err := h.pool.Exec(c.Request.Context(), `
		UPDATE categories SET name=$1, group_name=$2, description=$3, image_url=$4, sort_order=$5, is_active=$6, updated_at=NOW()
		WHERE id = $7
	`, req.Name, req.GroupName, req.Description, req.ImageURL, req.SortOrder, req.IsActive, id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update category"})
		return
	}
	h.logAudit(c, "category.update", "category", id, gin.H{"name": req.Name})
	c.JSON(http.StatusOK, gin.H{"updated": true})
}

func (h *AdminHandler) ListOrders(c *gin.Context) {
	status := c.Query("status")
	search := strings.TrimSpace(c.Query("q"))
	where := "WHERE 1=1"
	args := []any{}
	if status != "" && status != "all" {
		args = append(args, status)
		where += fmt.Sprintf(" AND order_status = $%d", len(args))
	}
	if search != "" {
		args = append(args, "%"+search+"%")
		idx := len(args)
		where += fmt.Sprintf(" AND (order_number ILIKE $%d OR customer_name ILIKE $%d OR customer_phone ILIKE $%d)", idx, idx, idx)
	}

	rows, err := h.pool.Query(c.Request.Context(), fmt.Sprintf(`
		SELECT id, order_number, user_id, customer_name, customer_phone, customer_email,
		       district, area, delivery_address, tracking_number, coupon_code,
		       subtotal, discount_amount, delivery_charge, total_amount,
		       payment_method, payment_status, transaction_reference, order_status, created_at, updated_at
		FROM orders %s ORDER BY created_at DESC LIMIT 100
	`, where), args...)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load orders"})
		return
	}
	defer rows.Close()
	items := make([]models.Order, 0)
	for rows.Next() {
		var o models.Order
		if rows.Scan(&o.ID, &o.OrderNumber, &o.UserID, &o.CustomerName, &o.CustomerPhone, &o.CustomerEmail, &o.District, &o.Area, &o.DeliveryAddress, &o.TrackingNumber, &o.CouponCode, &o.Subtotal, &o.DiscountAmount, &o.DeliveryCharge, &o.TotalAmount, &o.PaymentMethod, &o.PaymentStatus, &o.TransactionReference, &o.OrderStatus, &o.CreatedAt, &o.UpdatedAt) == nil {
			items = append(items, o)
		}
	}
	c.JSON(http.StatusOK, gin.H{"items": items})
}

func (h *AdminHandler) GetOrder(c *gin.Context) {
	id := c.Param("id")
	if !validators.IsValidUUID(id) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid order ID"})
		return
	}
	order, err := h.orderRepo.GetOrderByID(c.Request.Context(), id, true)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Order not found"})
		return
	}
	c.JSON(http.StatusOK, order)
}

func (h *AdminHandler) UpdateOrderStatus(c *gin.Context) {
	id := c.Param("id")
	if !validators.IsValidUUID(id) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid order ID"})
		return
	}
	var req struct {
		OrderStatus    string `json:"orderStatus"`
		PaymentStatus  string `json:"paymentStatus"`
		TrackingNumber string `json:"trackingNumber"`
		InternalNotes  string `json:"internalNotes"`
		Note           string `json:"note"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid payload"})
		return
	}
	validStatuses := map[string]bool{
		"pending": true, "confirmed": true, "processing": true,
		"shipped": true, "delivered": true, "cancelled": true, "returned": true,
	}
	if req.OrderStatus != "" && !validStatuses[req.OrderStatus] {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid order status"})
		return
	}

	u := middleware.GetCurrentUser(c)
	tx, err := h.pool.Begin(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Database error"})
		return
	}
	defer func() { _ = tx.Rollback(c.Request.Context()) }()

	var currentStatus string
	if err := tx.QueryRow(c.Request.Context(), `SELECT order_status FROM orders WHERE id = $1 FOR UPDATE`, id).Scan(&currentStatus); err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Order not found"})
		return
	}

	if req.OrderStatus != "" {
		_, err = tx.Exec(c.Request.Context(), `
			UPDATE orders SET order_status = $1, tracking_number = COALESCE(NULLIF($2, ''), tracking_number),
			                  internal_notes = $3, updated_at = NOW()
			WHERE id = $4
		`, req.OrderStatus, req.TrackingNumber, req.InternalNotes, id)
		if err == nil && req.OrderStatus != currentStatus {
			note := req.Note
			if note == "" {
				note = fmt.Sprintf("Status updated from %s to %s", currentStatus, req.OrderStatus)
			}
			_, _ = tx.Exec(c.Request.Context(), `
				INSERT INTO order_status_history (order_id, status, note, changed_by)
				VALUES ($1, $2, $3, $4)
			`, id, req.OrderStatus, note, u.ID)
		}
	}
	if req.PaymentStatus != "" {
		_, _ = tx.Exec(c.Request.Context(), `UPDATE orders SET payment_status = $1, updated_at = NOW() WHERE id = $2`, req.PaymentStatus, id)
		_, _ = tx.Exec(c.Request.Context(), `UPDATE payments SET status = $1, updated_at = NOW() WHERE order_id = $2`, req.PaymentStatus, id)
	}

	if err := tx.Commit(c.Request.Context()); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update order"})
		return
	}
	h.logAudit(c, "order.update", "order", id, req)
	order, _ := h.orderRepo.GetOrderByID(c.Request.Context(), id, true)
	c.JSON(http.StatusOK, order)
}

func (h *AdminHandler) ListInventory(c *gin.Context) {
	rows, err := h.pool.Query(c.Request.Context(), `
		SELECT v.id, p.id, p.name, v.sku, v.size, v.color, v.stock_quantity, v.low_stock_threshold
		FROM product_variants v
		JOIN products p ON p.id = v.product_id
		WHERE p.deleted_at IS NULL
		ORDER BY v.stock_quantity ASC, p.name ASC
	`)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load inventory"})
		return
	}
	defer rows.Close()
	items := make([]models.LowStockItem, 0)
	for rows.Next() {
		var it models.LowStockItem
		if rows.Scan(&it.VariantID, &it.ProductID, &it.ProductName, &it.SKU, &it.Size, &it.Color, &it.StockQuantity, &it.Threshold) == nil {
			items = append(items, it)
		}
	}

	movements := make([]models.InventoryMovement, 0)
	if mRows, err := h.pool.Query(c.Request.Context(), `
		SELECT m.id, m.variant_id, p.name, v.sku, v.size, v.color, m.user_id, m.order_id,
		       m.delta, m.stock_after, m.reason, m.notes, m.created_at
		FROM inventory_movements m
		JOIN product_variants v ON v.id = m.variant_id
		JOIN products p ON p.id = v.product_id
		ORDER BY m.created_at DESC LIMIT 50
	`); err == nil {
		defer mRows.Close()
		for mRows.Next() {
			var mv models.InventoryMovement
			if mRows.Scan(&mv.ID, &mv.VariantID, &mv.ProductName, &mv.SKU, &mv.Size, &mv.Color, &mv.UserID, &mv.OrderID, &mv.Delta, &mv.StockAfter, &mv.Reason, &mv.Notes, &mv.CreatedAt) == nil {
				movements = append(movements, mv)
			}
		}
	}
	c.JSON(http.StatusOK, gin.H{"items": items, "movements": movements})
}

func (h *AdminHandler) AdjustStock(c *gin.Context) {
	variantID := c.Param("variantId")
	if !validators.IsValidUUID(variantID) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid variant ID"})
		return
	}
	var req struct {
		Delta  int    `json:"delta"`
		Reason string `json:"reason"`
		Notes  string `json:"notes"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || req.Delta == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Non-zero delta is required"})
		return
	}
	if req.Reason == "" {
		req.Reason = "manual_adjustment"
	}
	u := middleware.GetCurrentUser(c)

	tx, err := h.pool.Begin(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Database error"})
		return
	}
	defer func() { _ = tx.Rollback(c.Request.Context()) }()

	var stockAfter int
	err = tx.QueryRow(c.Request.Context(), `
		UPDATE product_variants
		SET stock_quantity = stock_quantity + $1, updated_at = NOW()
		WHERE id = $2 AND (stock_quantity + $1) >= 0
		RETURNING stock_quantity
	`, req.Delta, variantID).Scan(&stockAfter)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Stock cannot go negative or variant not found"})
		return
	}

	_, _ = tx.Exec(c.Request.Context(), `
		INSERT INTO inventory_movements (variant_id, user_id, delta, stock_after, reason, notes)
		VALUES ($1, $2, $3, $4, $5, $6)
	`, variantID, u.ID, req.Delta, stockAfter, req.Reason, req.Notes)

	if err := tx.Commit(c.Request.Context()); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to record adjustment"})
		return
	}
	h.logAudit(c, "inventory.adjust", "variant", variantID, req)
	c.JSON(http.StatusOK, gin.H{"stockAfter": stockAfter})
}

func (h *AdminHandler) ListCustomers(c *gin.Context) {
	rows, err := h.pool.Query(c.Request.Context(), `
		SELECT u.id, u.full_name, u.email, u.phone, u.is_active, u.created_at,
		       COUNT(o.id) AS order_count,
		       COALESCE(SUM(o.total_amount) FILTER (WHERE o.order_status NOT IN ('cancelled','returned')), 0) AS total_spent
		FROM users u
		LEFT JOIN orders o ON o.user_id = u.id
		WHERE EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = u.id AND r.name = 'customer')
		GROUP BY u.id
		ORDER BY u.created_at DESC LIMIT 100
	`)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load customers"})
		return
	}
	defer rows.Close()
	type customerRow struct {
		ID         string    `json:"id"`
		FullName   string    `json:"fullName"`
		Email      string    `json:"email"`
		Phone      string    `json:"phone"`
		IsActive   bool      `json:"isActive"`
		CreatedAt  time.Time `json:"createdAt"`
		OrderCount int       `json:"orderCount"`
		TotalSpent float64   `json:"totalSpent"`
	}
	items := make([]customerRow, 0)
	for rows.Next() {
		var cr customerRow
		if rows.Scan(&cr.ID, &cr.FullName, &cr.Email, &cr.Phone, &cr.IsActive, &cr.CreatedAt, &cr.OrderCount, &cr.TotalSpent) == nil {
			items = append(items, cr)
		}
	}
	c.JSON(http.StatusOK, gin.H{"items": items})
}

func (h *AdminHandler) ListCoupons(c *gin.Context) {
	rows, err := h.pool.Query(c.Request.Context(), `
		SELECT id, code, description, discount_type, discount_value, min_order_amount,
		       max_discount_amount, usage_limit, used_count, starts_at, expires_at, is_active, created_at
		FROM coupons ORDER BY created_at DESC
	`)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load coupons"})
		return
	}
	defer rows.Close()
	items := make([]models.Coupon, 0)
	for rows.Next() {
		var cp models.Coupon
		if rows.Scan(&cp.ID, &cp.Code, &cp.Description, &cp.DiscountType, &cp.DiscountValue, &cp.MinOrderAmount, &cp.MaxDiscountAmount, &cp.UsageLimit, &cp.UsedCount, &cp.StartsAt, &cp.ExpiresAt, &cp.IsActive, &cp.CreatedAt) == nil {
			items = append(items, cp)
		}
	}
	c.JSON(http.StatusOK, gin.H{"items": items})
}

func (h *AdminHandler) CreateCoupon(c *gin.Context) {
	var req struct {
		Code              string   `json:"code"`
		Description       string   `json:"description"`
		DiscountType      string   `json:"discountType"`
		DiscountValue     float64  `json:"discountValue"`
		MinOrderAmount    float64  `json:"minOrderAmount"`
		MaxDiscountAmount *float64 `json:"maxDiscountAmount"`
		UsageLimit        *int     `json:"usageLimit"`
		IsActive          bool     `json:"isActive"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid coupon payload"})
		return
	}
	code := strings.ToUpper(strings.TrimSpace(req.Code))
	if code == "" || req.DiscountValue <= 0 || (req.DiscountType != "percentage" && req.DiscountType != "fixed") {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Valid code, discount type, and value are required"})
		return
	}
	var cp models.Coupon
	err := h.pool.QueryRow(c.Request.Context(), `
		INSERT INTO coupons (code, description, discount_type, discount_value, min_order_amount, max_discount_amount, usage_limit, is_active)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
		RETURNING id, code, description, discount_type, discount_value, min_order_amount, max_discount_amount, usage_limit, used_count, starts_at, expires_at, is_active, created_at
	`, code, req.Description, req.DiscountType, req.DiscountValue, req.MinOrderAmount, req.MaxDiscountAmount, req.UsageLimit, req.IsActive).Scan(
		&cp.ID, &cp.Code, &cp.Description, &cp.DiscountType, &cp.DiscountValue, &cp.MinOrderAmount, &cp.MaxDiscountAmount, &cp.UsageLimit, &cp.UsedCount, &cp.StartsAt, &cp.ExpiresAt, &cp.IsActive, &cp.CreatedAt,
	)
	if err != nil {
		c.JSON(http.StatusConflict, gin.H{"error": "Coupon code already exists"})
		return
	}
	h.logAudit(c, "coupon.create", "coupon", cp.ID, gin.H{"code": cp.Code})
	c.JSON(http.StatusCreated, cp)
}

func (h *AdminHandler) DeleteCoupon(c *gin.Context) {
	id := c.Param("id")
	if !validators.IsValidUUID(id) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid coupon ID"})
		return
	}
	_, _ = h.pool.Exec(c.Request.Context(), `DELETE FROM coupons WHERE id = $1`, id)
	h.logAudit(c, "coupon.delete", "coupon", id, nil)
	c.JSON(http.StatusOK, gin.H{"deleted": true})
}

func (h *AdminHandler) ListBanners(c *gin.Context) {
	rows, err := h.pool.Query(c.Request.Context(), `
		SELECT id, title, subtitle, cta_label, cta_href, secondary_cta_label, secondary_cta_href, image_url, placement, sort_order, is_active, created_at
		FROM banners ORDER BY placement ASC, sort_order ASC
	`)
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

func (h *AdminHandler) CreateBanner(c *gin.Context) {
	var req models.Banner
	if err := c.ShouldBindJSON(&req); err != nil || strings.TrimSpace(req.Title) == "" || strings.TrimSpace(req.ImageURL) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Title and image URL are required"})
		return
	}
	if !validators.IsSafeURL(req.ImageURL) || !validators.IsSafeURL(req.CTAHref) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid URL scheme in banner"})
		return
	}
	if req.Placement == "" {
		req.Placement = "hero"
	}
	err := h.pool.QueryRow(c.Request.Context(), `
		INSERT INTO banners (title, subtitle, cta_label, cta_href, secondary_cta_label, secondary_cta_href, image_url, placement, sort_order, is_active)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
		RETURNING id, created_at
	`, req.Title, req.Subtitle, req.CTALabel, req.CTAHref, req.SecondaryCTALabel, req.SecondaryCTAHref, req.ImageURL, req.Placement, req.SortOrder, req.IsActive).Scan(&req.ID, &req.CreatedAt)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create banner"})
		return
	}
	h.logAudit(c, "banner.create", "banner", req.ID, gin.H{"title": req.Title})
	c.JSON(http.StatusCreated, req)
}

func (h *AdminHandler) DeleteBanner(c *gin.Context) {
	id := c.Param("id")
	if !validators.IsValidUUID(id) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid banner ID"})
		return
	}
	_, _ = h.pool.Exec(c.Request.Context(), `DELETE FROM banners WHERE id = $1`, id)
	h.logAudit(c, "banner.delete", "banner", id, nil)
	c.JSON(http.StatusOK, gin.H{"deleted": true})
}

func (h *AdminHandler) ListCampaigns(c *gin.Context) {
	rows, err := h.pool.Query(c.Request.Context(), `
		SELECT id, slug, title, headline, subtitle, badge_label, image_url, cta_label, cta_href,
		       discount_percent, eligible_categories, starts_at, ends_at, is_active, sort_order, created_at
		FROM campaigns ORDER BY sort_order ASC, created_at DESC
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

func (h *AdminHandler) UpsertCampaign(c *gin.Context) {
	var req models.Campaign
	if err := c.ShouldBindJSON(&req); err != nil || strings.TrimSpace(req.Title) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Campaign title is required"})
		return
	}
	if req.Slug == "" {
		req.Slug = validators.Slugify(req.Title)
	}
	if !validators.IsSafeURL(req.ImageURL) || !validators.IsSafeURL(req.CTAHref) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid URL scheme in campaign"})
		return
	}
	if req.EligibleCategories == nil {
		req.EligibleCategories = []string{}
	}
	err := h.pool.QueryRow(c.Request.Context(), `
		INSERT INTO campaigns (slug, title, headline, subtitle, badge_label, image_url, cta_label, cta_href, discount_percent, eligible_categories, starts_at, ends_at, is_active, sort_order)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
		ON CONFLICT (slug) DO UPDATE SET
			title = EXCLUDED.title, headline = EXCLUDED.headline, subtitle = EXCLUDED.subtitle,
			badge_label = EXCLUDED.badge_label, image_url = EXCLUDED.image_url, cta_label = EXCLUDED.cta_label,
			cta_href = EXCLUDED.cta_href, discount_percent = EXCLUDED.discount_percent,
			eligible_categories = EXCLUDED.eligible_categories, starts_at = EXCLUDED.starts_at,
			ends_at = EXCLUDED.ends_at, is_active = EXCLUDED.is_active, sort_order = EXCLUDED.sort_order,
			updated_at = NOW()
		RETURNING id, created_at
	`, req.Slug, req.Title, req.Headline, req.Subtitle, req.BadgeLabel, req.ImageURL, req.CTALabel, req.CTAHref, req.DiscountPercent, req.EligibleCategories, req.StartsAt, req.EndsAt, req.IsActive, req.SortOrder).Scan(&req.ID, &req.CreatedAt)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to save campaign"})
		return
	}
	h.logAudit(c, "campaign.upsert", "campaign", req.ID, gin.H{"slug": req.Slug})
	c.JSON(http.StatusOK, req)
}

func (h *AdminHandler) DeleteCampaign(c *gin.Context) {
	id := c.Param("id")
	if !validators.IsValidUUID(id) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid campaign ID"})
		return
	}
	_, _ = h.pool.Exec(c.Request.Context(), `DELETE FROM campaigns WHERE id = $1`, id)
	h.logAudit(c, "campaign.delete", "campaign", id, nil)
	c.JSON(http.StatusOK, gin.H{"deleted": true})
}

func (h *AdminHandler) ListReviews(c *gin.Context) {
	rows, err := h.pool.Query(c.Request.Context(), `
		SELECT r.id, r.product_id, p.name, r.user_id, u.full_name, r.rating, r.title, r.comment, r.is_verified_purchase, r.is_approved, r.created_at
		FROM reviews r
		JOIN products p ON p.id = r.product_id
		JOIN users u ON u.id = r.user_id
		ORDER BY r.created_at DESC LIMIT 100
	`)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load reviews"})
		return
	}
	defer rows.Close()
	items := make([]models.Review, 0)
	for rows.Next() {
		var rv models.Review
		if rows.Scan(&rv.ID, &rv.ProductID, &rv.ProductName, &rv.UserID, &rv.UserName, &rv.Rating, &rv.Title, &rv.Comment, &rv.IsVerifiedPurchase, &rv.IsApproved, &rv.CreatedAt) == nil {
			items = append(items, rv)
		}
	}
	c.JSON(http.StatusOK, gin.H{"items": items})
}

func (h *AdminHandler) UpdateReviewApproval(c *gin.Context) {
	id := c.Param("id")
	if !validators.IsValidUUID(id) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid review ID"})
		return
	}
	var req struct {
		IsApproved bool `json:"isApproved"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid payload"})
		return
	}
	_, _ = h.pool.Exec(c.Request.Context(), `UPDATE reviews SET is_approved = $1, updated_at = NOW() WHERE id = $2`, req.IsApproved, id)
	h.logAudit(c, "review.moderate", "review", id, req)
	c.JSON(http.StatusOK, gin.H{"updated": true})
}

func (h *AdminHandler) GetSettings(c *gin.Context) {
	rows, err := h.pool.Query(c.Request.Context(), `SELECT key, value FROM store_settings`)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load settings"})
		return
	}
	defer rows.Close()
	out := map[string]any{}
	for rows.Next() {
		var k string
		var raw []byte
		if rows.Scan(&k, &raw) == nil {
			var v any
			if json.Unmarshal(raw, &v) == nil {
				out[k] = v
			}
		}
	}
	c.JSON(http.StatusOK, out)
}

func (h *AdminHandler) UpdateSetting(c *gin.Context) {
	key := strings.TrimSpace(c.Param("key"))
	if key == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Setting key is required"})
		return
	}
	var body any
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid JSON value"})
		return
	}
	raw, _ := json.Marshal(body)
	_, err := h.pool.Exec(c.Request.Context(), `
		INSERT INTO store_settings (key, value, updated_at) VALUES ($1, $2, NOW())
		ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
	`, key, raw)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update setting"})
		return
	}
	h.logAudit(c, "settings.update", "setting", key, body)
	c.JSON(http.StatusOK, gin.H{"key": key, "value": body})
}

func (h *AdminHandler) ListAuditLogs(c *gin.Context) {
	ctx := c.Request.Context()
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "100"))
	if limit < 1 {
		limit = 50
	}
	if limit > 250 {
		limit = 250
	}

	where := "WHERE 1=1"
	args := []any{}
	if rt := strings.TrimSpace(c.Query("resourceType")); rt != "" && rt != "all" {
		args = append(args, rt)
		where += fmt.Sprintf(" AND a.resource_type = $%d", len(args))
	}
	if act := strings.TrimSpace(c.Query("action")); act != "" {
		args = append(args, act+"%")
		where += fmt.Sprintf(" AND a.action ILIKE $%d", len(args))
	}
	if q := strings.TrimSpace(c.Query("q")); q != "" {
		args = append(args, "%"+q+"%")
		idx := len(args)
		where += fmt.Sprintf(" AND (COALESCE(u.email,'') ILIKE $%d OR a.action ILIKE $%d OR a.resource_type ILIKE $%d OR COALESCE(a.resource_id,'') ILIKE $%d OR COALESCE(a.details::text,'') ILIKE $%d)", idx, idx, idx, idx, idx)
	}

	args = append(args, limit)
	query := fmt.Sprintf(`
		SELECT a.id, COALESCE(u.email, 'system'), a.action, a.resource_type, a.resource_id, a.details, a.ip_address, a.created_at
		FROM admin_audit_logs a
		LEFT JOIN users u ON u.id = a.user_id
		%s
		ORDER BY a.created_at DESC
		LIMIT $%d
	`, where, len(args))

	rows, err := h.pool.Query(ctx, query, args...)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load audit logs"})
		return
	}
	defer rows.Close()
	items := make([]models.AuditLogEntry, 0)
	for rows.Next() {
		var r models.AuditLogEntry
		var raw []byte
		if rows.Scan(&r.ID, &r.ActorEmail, &r.Action, &r.ResourceType, &r.ResourceID, &raw, &r.IPAddress, &r.CreatedAt) == nil {
			_ = json.Unmarshal(raw, &r.Details)
			items = append(items, r)
		}
	}

	var total, last24h, uniqueActors int
	_ = h.pool.QueryRow(ctx, `SELECT COUNT(*) FROM admin_audit_logs`).Scan(&total)
	_ = h.pool.QueryRow(ctx, `SELECT COUNT(*) FROM admin_audit_logs WHERE created_at >= NOW() - INTERVAL '24 hours'`).Scan(&last24h)
	_ = h.pool.QueryRow(ctx, `SELECT COUNT(DISTINCT user_id) FROM admin_audit_logs WHERE user_id IS NOT NULL`).Scan(&uniqueActors)

	byResource := map[string]int{}
	if sRows, err := h.pool.Query(ctx, `SELECT resource_type, COUNT(*) FROM admin_audit_logs GROUP BY resource_type`); err == nil {
		defer sRows.Close()
		for sRows.Next() {
			var k string
			var cnt int
			if sRows.Scan(&k, &cnt) == nil {
				byResource[k] = cnt
			}
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"items":        items,
		"total":        total,
		"last24h":      last24h,
		"uniqueActors": uniqueActors,
		"byResource":   byResource,
	})
}
