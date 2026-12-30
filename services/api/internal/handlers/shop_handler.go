package handlers

import (
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"mr-raw420/api/internal/config"
	"mr-raw420/api/internal/middleware"
	"mr-raw420/api/internal/repositories"
	"mr-raw420/api/internal/validators"
)

type ShopHandler struct {
	pool      *pgxpool.Pool
	cfg       *config.Config
	orderRepo *repositories.OrderRepo
}

func NewShopHandler(pool *pgxpool.Pool, cfg *config.Config, orderRepo *repositories.OrderRepo) *ShopHandler {
	return &ShopHandler{pool: pool, cfg: cfg, orderRepo: orderRepo}
}

func (h *ShopHandler) resolveOwner(c *gin.Context, createGuestCookie bool) (*string, string) {
	if u := middleware.GetCurrentUser(c); u != nil {
		id := u.ID
		return &id, ""
	}
	guest, err := c.Cookie(middleware.GuestCartCookie)
	if err == nil && guest != "" {
		return nil, guest
	}
	if !createGuestCookie {
		return nil, ""
	}
	guest = uuid.NewString()
	http.SetCookie(c.Writer, &http.Cookie{
		Name:     middleware.GuestCartCookie,
		Value:    guest,
		Path:     "/",
		Domain:   h.cfg.CookieDomain,
		MaxAge:   60 * 60 * 24 * 30,
		HttpOnly: true,
		Secure:   h.cfg.CookieSecure,
		SameSite: http.SameSiteLaxMode,
	})
	return nil, guest
}

func (h *ShopHandler) GetCart(c *gin.Context) {
	userID, guest := h.resolveOwner(c, true)
	summary, err := h.orderRepo.GetCartSummary(c.Request.Context(), userID, guest)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load cart"})
		return
	}
	c.JSON(http.StatusOK, summary)
}

func (h *ShopHandler) AddToCart(c *gin.Context) {
	var req struct {
		ProductID string `json:"productId"`
		VariantID string `json:"variantId"`
		Quantity  int    `json:"quantity"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request payload"})
		return
	}
	if !validators.IsValidUUID(req.VariantID) || req.Quantity <= 0 || req.Quantity > 50 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Valid variant and quantity (1–50) are required"})
		return
	}

	var productID string
	var stock int
	var active bool
	err := h.pool.QueryRow(c.Request.Context(), `
		SELECT v.product_id, v.stock_quantity, (v.is_active AND p.status = 'active' AND p.deleted_at IS NULL)
		FROM product_variants v
		JOIN products p ON p.id = v.product_id
		WHERE v.id = $1
	`, req.VariantID).Scan(&productID, &stock, &active)
	if err != nil || !active {
		c.JSON(http.StatusNotFound, gin.H{"error": "Selected variant is unavailable"})
		return
	}
	if stock < req.Quantity {
		c.JSON(http.StatusConflict, gin.H{"error": "Insufficient stock for the selected quantity"})
		return
	}

	userID, guest := h.resolveOwner(c, true)
	cartID, _, err := h.orderRepo.GetOrCreateCart(c.Request.Context(), userID, guest)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to access cart"})
		return
	}

	_, err = h.pool.Exec(c.Request.Context(), `
		INSERT INTO cart_items (cart_id, product_id, variant_id, quantity)
		VALUES ($1, $2, $3, $4)
		ON CONFLICT (cart_id, variant_id)
		DO UPDATE SET quantity = LEAST($5, LEAST(50, cart_items.quantity + EXCLUDED.quantity)), updated_at = NOW()
	`, cartID, productID, req.VariantID, req.Quantity, stock)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update cart"})
		return
	}

	summary, _ := h.orderRepo.GetCartSummary(c.Request.Context(), userID, guest)
	c.JSON(http.StatusOK, summary)
}

func (h *ShopHandler) UpdateCartItem(c *gin.Context) {
	itemID := c.Param("itemId")
	if !validators.IsValidUUID(itemID) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid item ID"})
		return
	}
	var req struct {
		Quantity int `json:"quantity"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || req.Quantity < 0 || req.Quantity > 50 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Quantity must be between 0 and 50"})
		return
	}

	userID, guest := h.resolveOwner(c, true)
	cartID, _, err := h.orderRepo.GetOrCreateCart(c.Request.Context(), userID, guest)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to access cart"})
		return
	}

	if req.Quantity == 0 {
		_, _ = h.pool.Exec(c.Request.Context(), `DELETE FROM cart_items WHERE id = $1 AND cart_id = $2`, itemID, cartID)
	} else {
		var stock int
		err := h.pool.QueryRow(c.Request.Context(), `
			SELECT v.stock_quantity FROM cart_items ci
			JOIN product_variants v ON v.id = ci.variant_id
			WHERE ci.id = $1 AND ci.cart_id = $2
		`, itemID, cartID).Scan(&stock)
		if err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Cart item not found"})
			return
		}
		if req.Quantity > stock {
			c.JSON(http.StatusConflict, gin.H{"error": "Requested quantity exceeds available stock"})
			return
		}
		_, _ = h.pool.Exec(c.Request.Context(), `UPDATE cart_items SET quantity = $1, updated_at = NOW() WHERE id = $2 AND cart_id = $3`, req.Quantity, itemID, cartID)
	}

	summary, _ := h.orderRepo.GetCartSummary(c.Request.Context(), userID, guest)
	c.JSON(http.StatusOK, summary)
}

func (h *ShopHandler) RemoveCartItem(c *gin.Context) {
	itemID := c.Param("itemId")
	if !validators.IsValidUUID(itemID) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid item ID"})
		return
	}
	userID, guest := h.resolveOwner(c, true)
	cartID, _, err := h.orderRepo.GetOrCreateCart(c.Request.Context(), userID, guest)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to access cart"})
		return
	}
	_, _ = h.pool.Exec(c.Request.Context(), `DELETE FROM cart_items WHERE id = $1 AND cart_id = $2`, itemID, cartID)
	summary, _ := h.orderRepo.GetCartSummary(c.Request.Context(), userID, guest)
	c.JSON(http.StatusOK, summary)
}

func (h *ShopHandler) ApplyCoupon(c *gin.Context) {
	var req struct {
		Code string `json:"code"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}
	userID, guest := h.resolveOwner(c, true)
	summary, err := h.orderRepo.GetCartSummary(c.Request.Context(), userID, guest)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load cart"})
		return
	}
	code := strings.ToUpper(strings.TrimSpace(req.Code))
	if code == "" {
		_, _ = h.pool.Exec(c.Request.Context(), `UPDATE carts SET coupon_code = NULL WHERE id = $1`, summary.ID)
		updated, _ := h.orderRepo.GetCartSummary(c.Request.Context(), userID, guest)
		c.JSON(http.StatusOK, updated)
		return
	}
	if _, _, err := h.orderRepo.ValidateAndCalcCoupon(c.Request.Context(), code, summary.Subtotal); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	_, _ = h.pool.Exec(c.Request.Context(), `UPDATE carts SET coupon_code = $1 WHERE id = $2`, code, summary.ID)
	updated, _ := h.orderRepo.GetCartSummary(c.Request.Context(), userID, guest)
	c.JSON(http.StatusOK, updated)
}

func (h *ShopHandler) ValidateCouponPublic(c *gin.Context) {
	var req struct {
		Code     string  `json:"code"`
		Subtotal float64 `json:"subtotal"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}
	cp, disc, err := h.orderRepo.ValidateAndCalcCoupon(c.Request.Context(), req.Code, req.Subtotal)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"coupon": cp, "discountAmount": disc})
}

func (h *ShopHandler) Checkout(c *gin.Context) {
	var req struct {
		CustomerName         string `json:"customerName"`
		CustomerPhone        string `json:"customerPhone"`
		CustomerEmail        string `json:"customerEmail"`
		District             string `json:"district"`
		Area                 string `json:"area"`
		DeliveryAddress      string `json:"deliveryAddress"`
		DeliveryInstructions string `json:"deliveryInstructions"`
		OrderNotes           string `json:"orderNotes"`
		PaymentMethod        string `json:"paymentMethod"`
		TransactionReference string `json:"transactionReference"`
		CouponCode           string `json:"couponCode"`
		Items                []struct {
			VariantID string `json:"variantId"`
			Quantity  int    `json:"quantity"`
		} `json:"items"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid checkout payload"})
		return
	}

	req.CustomerName = strings.TrimSpace(req.CustomerName)
	req.CustomerPhone = validators.NormalizeBDPhone(req.CustomerPhone)
	req.District = strings.TrimSpace(req.District)
	req.DeliveryAddress = strings.TrimSpace(req.DeliveryAddress)
	req.PaymentMethod = strings.ToLower(strings.TrimSpace(req.PaymentMethod))
	if req.PaymentMethod == "" {
		req.PaymentMethod = "cod"
	}

	if len(req.CustomerName) < 2 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Full name is required"})
		return
	}
	if !validators.IsValidBDPhone(req.CustomerPhone) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Please enter a valid Bangladesh phone number (e.g. 017XXXXXXXX)"})
		return
	}
	if req.District == "" || req.DeliveryAddress == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "District and delivery address are required"})
		return
	}
	if req.PaymentMethod != "cod" && req.PaymentMethod != "bkash" && req.PaymentMethod != "nagad" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Unsupported payment method"})
		return
	}
	if (req.PaymentMethod == "bkash" || req.PaymentMethod == "nagad") && strings.TrimSpace(req.TransactionReference) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Transaction ID is required for bKash/Nagad manual verification"})
		return
	}

	userID, guest := h.resolveOwner(c, false)
	in := repositories.CheckoutInput{
		UserID:               userID,
		GuestToken:           guest,
		IdempotencyKey:       c.GetHeader("Idempotency-Key"),
		CustomerName:         req.CustomerName,
		CustomerPhone:        req.CustomerPhone,
		CustomerEmail:        strings.TrimSpace(req.CustomerEmail),
		District:             req.District,
		Area:                 strings.TrimSpace(req.Area),
		DeliveryAddress:      req.DeliveryAddress,
		DeliveryInstructions: strings.TrimSpace(req.DeliveryInstructions),
		OrderNotes:           strings.TrimSpace(req.OrderNotes),
		PaymentMethod:        req.PaymentMethod,
		TransactionReference: strings.TrimSpace(req.TransactionReference),
		CouponCode:           strings.TrimSpace(req.CouponCode),
	}
	for _, it := range req.Items {
		in.Items = append(in.Items, struct {
			VariantID string
			Quantity  int
		}{VariantID: it.VariantID, Quantity: it.Quantity})
	}

	order, err := h.orderRepo.CreateOrderTx(c.Request.Context(), in)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, order)
}

func (h *ShopHandler) ListMyOrders(c *gin.Context) {
	u := middleware.GetCurrentUser(c)
	items, err := h.orderRepo.ListUserOrders(c.Request.Context(), u.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load orders"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"items": items})
}

func (h *ShopHandler) GetMyOrder(c *gin.Context) {
	u := middleware.GetCurrentUser(c)
	order, err := h.orderRepo.GetOrderByNumber(c.Request.Context(), c.Param("orderNumber"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Order not found"})
		return
	}
	if order.UserID == nil || *order.UserID != u.ID {
		c.JSON(http.StatusForbidden, gin.H{"error": "Access denied"})
		return
	}
	c.JSON(http.StatusOK, order)
}

func (h *ShopHandler) TrackOrder(c *gin.Context) {
	orderNumber := strings.TrimSpace(c.Query("orderNumber"))
	phone := validators.NormalizeBDPhone(c.Query("phone"))
	if orderNumber == "" || phone == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Order number and phone number are required"})
		return
	}
	order, err := h.orderRepo.GetOrderByNumber(c.Request.Context(), orderNumber)
	if err != nil || validators.NormalizeBDPhone(order.CustomerPhone) != phone {
		c.JSON(http.StatusNotFound, gin.H{"error": "No matching order found for that order number and phone"})
		return
	}
	// Data masking on unauthenticated tracking response (ISO/IEC 27002:2022 §8.11)
	order.CustomerPhone = validators.MaskPhone(order.CustomerPhone)
	order.CustomerEmail = validators.MaskEmail(order.CustomerEmail)
	order.InternalNotes = ""
	c.JSON(http.StatusOK, order)
}

func (h *ShopHandler) GetWishlist(c *gin.Context) {
	u := middleware.GetCurrentUser(c)
	rows, err := h.pool.Query(c.Request.Context(), `
		SELECT p.id, p.name, p.slug, p.sku, p.regular_price, p.sale_price, c.name,
		       COALESCE((SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1), ''),
		       COALESCE((SELECT SUM(v.stock_quantity) FROM product_variants v WHERE v.product_id = p.id AND v.is_active = TRUE), 0)
		FROM wishlists w
		JOIN wishlist_items wi ON wi.wishlist_id = w.id
		JOIN products p ON p.id = wi.product_id
		JOIN categories c ON c.id = p.category_id
		WHERE w.user_id = $1 AND p.deleted_at IS NULL AND p.status = 'active'
		ORDER BY wi.created_at DESC
	`, u.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load wishlist"})
		return
	}
	defer rows.Close()

	type wishItem struct {
		ProductID    string   `json:"productId"`
		Name         string   `json:"name"`
		Slug         string   `json:"slug"`
		SKU          string   `json:"sku"`
		RegularPrice float64  `json:"regularPrice"`
		SalePrice    *float64 `json:"salePrice,omitempty"`
		CategoryName string   `json:"categoryName"`
		ImageURL     string   `json:"imageUrl"`
		TotalStock   int      `json:"totalStock"`
	}
	items := make([]wishItem, 0)
	for rows.Next() {
		var it wishItem
		if rows.Scan(&it.ProductID, &it.Name, &it.Slug, &it.SKU, &it.RegularPrice, &it.SalePrice, &it.CategoryName, &it.ImageURL, &it.TotalStock) == nil {
			items = append(items, it)
		}
	}
	c.JSON(http.StatusOK, gin.H{"items": items})
}

func (h *ShopHandler) ToggleWishlist(c *gin.Context) {
	u := middleware.GetCurrentUser(c)
	var req struct {
		ProductID string `json:"productId"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || !validators.IsValidUUID(req.ProductID) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Valid product ID is required"})
		return
	}
	var wishlistID string
	err := h.pool.QueryRow(c.Request.Context(), `
		INSERT INTO wishlists (user_id) VALUES ($1)
		ON CONFLICT (user_id) DO UPDATE SET user_id = EXCLUDED.user_id
		RETURNING id
	`, u.ID).Scan(&wishlistID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to access wishlist"})
		return
	}

	var exists bool
	_ = h.pool.QueryRow(c.Request.Context(), `SELECT EXISTS(SELECT 1 FROM wishlist_items WHERE wishlist_id = $1 AND product_id = $2)`, wishlistID, req.ProductID).Scan(&exists)
	if exists {
		_, _ = h.pool.Exec(c.Request.Context(), `DELETE FROM wishlist_items WHERE wishlist_id = $1 AND product_id = $2`, wishlistID, req.ProductID)
		c.JSON(http.StatusOK, gin.H{"inWishlist": false})
		return
	}
	_, _ = h.pool.Exec(c.Request.Context(), `INSERT INTO wishlist_items (wishlist_id, product_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, wishlistID, req.ProductID)
	c.JSON(http.StatusOK, gin.H{"inWishlist": true})
}
