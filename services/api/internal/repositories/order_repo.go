package repositories

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"math"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"mr-raw420/api/internal/models"
)

type OrderRepo struct {
	pool *pgxpool.Pool
}

func NewOrderRepo(pool *pgxpool.Pool) *OrderRepo {
	return &OrderRepo{pool: pool}
}

func (r *OrderRepo) GetDeliveryConfig(ctx context.Context) models.DeliveryConfig {
	cfg := models.DeliveryConfig{
		InsideDhakaCharge:  70,
		OutsideDhakaCharge: 130,
		FreeDeliveryAbove:  0,
		InsideDhakaETA:     "2–3 business days (configurable)",
		OutsideDhakaETA:    "3–5 business days (configurable)",
	}
	var raw []byte
	err := r.pool.QueryRow(ctx, `SELECT value FROM store_settings WHERE key = 'delivery'`).Scan(&raw)
	if err == nil {
		_ = json.Unmarshal(raw, &cfg)
	}
	return cfg
}

func (r *OrderRepo) ValidateAndCalcCoupon(ctx context.Context, code string, subtotal float64) (*models.Coupon, float64, error) {
	code = strings.ToUpper(strings.TrimSpace(code))
	if code == "" {
		return nil, 0, nil
	}
	var cp models.Coupon
	err := r.pool.QueryRow(ctx, `
		SELECT id, code, description, discount_type, discount_value, min_order_amount,
		       max_discount_amount, usage_limit, used_count, starts_at, expires_at, is_active, created_at
		FROM coupons WHERE UPPER(code) = $1
	`, code).Scan(
		&cp.ID, &cp.Code, &cp.Description, &cp.DiscountType, &cp.DiscountValue,
		&cp.MinOrderAmount, &cp.MaxDiscountAmount, &cp.UsageLimit, &cp.UsedCount,
		&cp.StartsAt, &cp.ExpiresAt, &cp.IsActive, &cp.CreatedAt,
	)
	if err != nil {
		return nil, 0, fmt.Errorf("invalid coupon code")
	}
	if !cp.IsActive {
		return nil, 0, fmt.Errorf("coupon is no longer active")
	}
	now := time.Now()
	if cp.StartsAt != nil && now.Before(*cp.StartsAt) {
		return nil, 0, fmt.Errorf("coupon is not yet valid")
	}
	if cp.ExpiresAt != nil && now.After(*cp.ExpiresAt) {
		return nil, 0, fmt.Errorf("coupon has expired")
	}
	if cp.UsageLimit != nil && cp.UsedCount >= *cp.UsageLimit {
		return nil, 0, fmt.Errorf("coupon usage limit reached")
	}
	if subtotal < cp.MinOrderAmount {
		return nil, 0, fmt.Errorf("minimum order amount of ৳%.0f required for this coupon", cp.MinOrderAmount)
	}
	var discount float64
	if cp.DiscountType == "percentage" {
		discount = math.Round(subtotal * (cp.DiscountValue / 100.0))
	} else {
		discount = cp.DiscountValue
	}
	if cp.MaxDiscountAmount != nil && discount > *cp.MaxDiscountAmount {
		discount = *cp.MaxDiscountAmount
	}
	if discount > subtotal {
		discount = subtotal
	}
	return &cp, discount, nil
}

func (r *OrderRepo) GetOrCreateCart(ctx context.Context, userID *string, guestToken string) (string, string, error) {
	var cartID string
	var couponCode *string
	if userID != nil && *userID != "" {
		err := r.pool.QueryRow(ctx, `SELECT id, coupon_code FROM carts WHERE user_id = $1`, *userID).Scan(&cartID, &couponCode)
		if err == nil {
			if couponCode != nil {
				return cartID, *couponCode, nil
			}
			return cartID, "", nil
		}
		err = r.pool.QueryRow(ctx, `
			INSERT INTO carts (user_id) VALUES ($1)
			ON CONFLICT (user_id) DO UPDATE SET updated_at = NOW()
			RETURNING id, coupon_code
		`, *userID).Scan(&cartID, &couponCode)
		if err != nil {
			return "", "", err
		}
		if couponCode != nil {
			return cartID, *couponCode, nil
		}
		return cartID, "", nil
	}

	err := r.pool.QueryRow(ctx, `SELECT id, coupon_code FROM carts WHERE guest_token = $1`, guestToken).Scan(&cartID, &couponCode)
	if err == nil {
		if couponCode != nil {
			return cartID, *couponCode, nil
		}
		return cartID, "", nil
	}
	err = r.pool.QueryRow(ctx, `
		INSERT INTO carts (guest_token) VALUES ($1)
		ON CONFLICT (guest_token) DO UPDATE SET updated_at = NOW()
		RETURNING id, coupon_code
	`, guestToken).Scan(&cartID, &couponCode)
	if err != nil {
		return "", "", err
	}
	if couponCode != nil {
		return cartID, *couponCode, nil
	}
	return cartID, "", nil
}

func (r *OrderRepo) MergeGuestCart(ctx context.Context, userID, guestToken string) error {
	if guestToken == "" || userID == "" {
		return nil
	}
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	var guestCartID string
	err = tx.QueryRow(ctx, `SELECT id FROM carts WHERE guest_token = $1`, guestToken).Scan(&guestCartID)
	if err != nil {
		return nil
	}

	var userCartID string
	err = tx.QueryRow(ctx, `
		INSERT INTO carts (user_id) VALUES ($1)
		ON CONFLICT (user_id) DO UPDATE SET updated_at = NOW()
		RETURNING id
	`, userID).Scan(&userCartID)
	if err != nil {
		return err
	}

	rows, err := tx.Query(ctx, `SELECT product_id, variant_id, quantity FROM cart_items WHERE cart_id = $1`, guestCartID)
	if err != nil {
		return err
	}
	type item struct {
		pid, vid string
		qty      int
	}
	var items []item
	for rows.Next() {
		var it item
		if rows.Scan(&it.pid, &it.vid, &it.qty) == nil {
			items = append(items, it)
		}
	}
	rows.Close()

	for _, it := range items {
		_, err = tx.Exec(ctx, `
			INSERT INTO cart_items (cart_id, product_id, variant_id, quantity)
			VALUES ($1, $2, $3, $4)
			ON CONFLICT (cart_id, variant_id)
			DO UPDATE SET quantity = LEAST(50, cart_items.quantity + EXCLUDED.quantity), updated_at = NOW()
		`, userCartID, it.pid, it.vid, it.qty)
		if err != nil {
			return err
		}
	}
	_, _ = tx.Exec(ctx, `DELETE FROM carts WHERE id = $1`, guestCartID)
	return tx.Commit(ctx)
}

func (r *OrderRepo) GetCartSummary(ctx context.Context, userID *string, guestToken string) (*models.CartSummary, error) {
	cartID, couponCode, err := r.GetOrCreateCart(ctx, userID, guestToken)
	if err != nil {
		return nil, err
	}

	rows, err := r.pool.Query(ctx, `
		SELECT ci.id, ci.product_id, p.name, p.slug, ci.variant_id,
		       v.sku, v.size, v.color, v.color_hex,
		       COALESCE((SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1), ''),
		       COALESCE(v.price_override, p.sale_price, p.regular_price) AS unit_price,
		       p.regular_price,
		       ci.quantity, v.stock_quantity
		FROM cart_items ci
		JOIN products p ON p.id = ci.product_id
		JOIN product_variants v ON v.id = ci.variant_id
		WHERE ci.cart_id = $1 AND p.deleted_at IS NULL AND p.status = 'active' AND v.is_active = TRUE
		ORDER BY ci.created_at ASC
	`, cartID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	summary := &models.CartSummary{
		ID:         cartID,
		Items:      make([]models.CartItemView, 0),
		CouponCode: couponCode,
	}
	for rows.Next() {
		var it models.CartItemView
		if err := rows.Scan(
			&it.ID, &it.ProductID, &it.ProductName, &it.ProductSlug, &it.VariantID,
			&it.SKU, &it.Size, &it.Color, &it.ColorHex, &it.ImageURL,
			&it.UnitPrice, &it.RegularPrice, &it.Quantity, &it.Stock,
		); err != nil {
			return nil, err
		}
		it.LineTotal = it.UnitPrice * float64(it.Quantity)
		summary.Items = append(summary.Items, it)
		summary.ItemCount += it.Quantity
		summary.Subtotal += it.LineTotal
	}

	if couponCode != "" && summary.Subtotal > 0 {
		if _, disc, err := r.ValidateAndCalcCoupon(ctx, couponCode, summary.Subtotal); err == nil {
			summary.DiscountAmount = disc
		} else {
			summary.CouponCode = ""
		}
	}
	summary.Total = summary.Subtotal - summary.DiscountAmount
	if summary.Total < 0 {
		summary.Total = 0
	}
	return summary, nil
}

type CheckoutInput struct {
	UserID               *string
	GuestToken           string
	IdempotencyKey       string
	CustomerName         string
	CustomerPhone        string
	CustomerEmail        string
	District             string
	Area                 string
	DeliveryAddress      string
	DeliveryInstructions string
	OrderNotes           string
	PaymentMethod        string
	TransactionReference string
	CouponCode           string
	Items                []struct {
		VariantID string
		Quantity  int
	}
}

func generateOrderNumber() string {
	b := make([]byte, 3)
	_, _ = rand.Read(b)
	return fmt.Sprintf("MR420-%s-%s", time.Now().Format("060102"), strings.ToUpper(hex.EncodeToString(b)))
}

func (r *OrderRepo) CreateOrderTx(ctx context.Context, in CheckoutInput) (*models.Order, error) {
	tx, err := r.pool.BeginTx(ctx, pgx.TxOptions{})
	if err != nil {
		return nil, err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	// Idempotency check
	if in.IdempotencyKey != "" {
		var existingOrderID string
		err := tx.QueryRow(ctx, `SELECT id FROM orders WHERE idempotency_key = $1`, in.IdempotencyKey).Scan(&existingOrderID)
		if err == nil {
			_ = tx.Commit(ctx)
			return r.GetOrderByID(ctx, existingOrderID, false)
		}
	}

	// Build line items from cart or explicit items
	type reqLine struct {
		VariantID string
		Quantity  int
	}
	var requested []reqLine
	var cartID string
	if len(in.Items) > 0 {
		for _, it := range in.Items {
			requested = append(requested, reqLine{VariantID: it.VariantID, Quantity: it.Quantity})
		}
	} else {
		var cErr error
		if in.UserID != nil && *in.UserID != "" {
			cErr = tx.QueryRow(ctx, `SELECT id FROM carts WHERE user_id = $1`, *in.UserID).Scan(&cartID)
		} else if in.GuestToken != "" {
			cErr = tx.QueryRow(ctx, `SELECT id FROM carts WHERE guest_token = $1`, in.GuestToken).Scan(&cartID)
		}
		if cErr != nil {
			return nil, fmt.Errorf("your cart is empty")
		}
		rows, err := tx.Query(ctx, `SELECT variant_id, quantity FROM cart_items WHERE cart_id = $1`, cartID)
		if err != nil {
			return nil, err
		}
		for rows.Next() {
			var rl reqLine
			if err := rows.Scan(&rl.VariantID, &rl.Quantity); err != nil {
				rows.Close()
				return nil, err
			}
			requested = append(requested, rl)
		}
		rows.Close()
	}

	if len(requested) == 0 {
		return nil, fmt.Errorf("your cart is empty")
	}

	type lockedItem struct {
		ProductID   string
		VariantID   string
		ProductName string
		ProductSlug string
		SKU         string
		Size        string
		Color       string
		ImageURL    string
		UnitPrice   float64
		Quantity    int
		StockBefore int
		LineTotal   float64
	}
	locked := make([]lockedItem, 0, len(requested))
	var subtotal float64

	for _, rl := range requested {
		if rl.Quantity <= 0 || rl.Quantity > 50 {
			return nil, fmt.Errorf("invalid quantity")
		}
		var li lockedItem
		var isActive bool
		err := tx.QueryRow(ctx, `
			SELECT p.id, v.id, p.name, p.slug, v.sku, v.size, v.color,
			       COALESCE((SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1), ''),
			       COALESCE(v.price_override, p.sale_price, p.regular_price),
			       v.stock_quantity, (v.is_active AND p.status = 'active' AND p.deleted_at IS NULL)
			FROM product_variants v
			JOIN products p ON p.id = v.product_id
			WHERE v.id = $1
			FOR UPDATE OF v
		`, rl.VariantID).Scan(
			&li.ProductID, &li.VariantID, &li.ProductName, &li.ProductSlug,
			&li.SKU, &li.Size, &li.Color, &li.ImageURL, &li.UnitPrice, &li.StockBefore, &isActive,
		)
		if err != nil {
			return nil, fmt.Errorf("product variant not found")
		}
		if !isActive {
			return nil, fmt.Errorf("%s (%s/%s) is no longer available", li.ProductName, li.Size, li.Color)
		}
		if li.StockBefore < rl.Quantity {
			return nil, fmt.Errorf("insufficient stock for %s (%s/%s): only %d left", li.ProductName, li.Size, li.Color, li.StockBefore)
		}
		li.Quantity = rl.Quantity
		li.LineTotal = li.UnitPrice * float64(rl.Quantity)
		subtotal += li.LineTotal
		locked = append(locked, li)
	}

	// Coupon calculation on server
	var couponID *string
	var appliedCode string
	var discountAmount float64
	if strings.TrimSpace(in.CouponCode) != "" {
		cp, disc, err := r.ValidateAndCalcCoupon(ctx, in.CouponCode, subtotal)
		if err != nil {
			return nil, err
		}
		if cp != nil {
			couponID = &cp.ID
			appliedCode = cp.Code
			discountAmount = disc
		}
	}

	// Delivery charge on server
	dCfg := r.GetDeliveryConfig(ctx)
	deliveryCharge := dCfg.OutsideDhakaCharge
	if strings.EqualFold(strings.TrimSpace(in.District), "Dhaka") {
		deliveryCharge = dCfg.InsideDhakaCharge
	}
	if dCfg.FreeDeliveryAbove > 0 && (subtotal-discountAmount) >= dCfg.FreeDeliveryAbove {
		deliveryCharge = 0
	}

	totalAmount := subtotal - discountAmount + deliveryCharge
	if totalAmount < 0 {
		totalAmount = 0
	}

	paymentStatus := "pending"
	if in.PaymentMethod == "bkash" || in.PaymentMethod == "nagad" {
		if strings.TrimSpace(in.TransactionReference) != "" {
			paymentStatus = "awaiting_verification"
		}
	}

	orderNumber := generateOrderNumber()
	var idemp *string
	if strings.TrimSpace(in.IdempotencyKey) != "" {
		k := strings.TrimSpace(in.IdempotencyKey)
		idemp = &k
	}

	var orderID string
	err = tx.QueryRow(ctx, `
		INSERT INTO orders (
			order_number, idempotency_key, user_id,
			customer_name, customer_phone, customer_email,
			district, area, delivery_address, delivery_instructions, order_notes,
			coupon_id, coupon_code, subtotal, discount_amount, delivery_charge, total_amount,
			payment_method, payment_status, transaction_reference, order_status
		) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,'pending')
		RETURNING id
	`, orderNumber, idemp, in.UserID,
		in.CustomerName, in.CustomerPhone, in.CustomerEmail,
		in.District, in.Area, in.DeliveryAddress, in.DeliveryInstructions, in.OrderNotes,
		couponID, appliedCode, subtotal, discountAmount, deliveryCharge, totalAmount,
		in.PaymentMethod, paymentStatus, in.TransactionReference,
	).Scan(&orderID)
	if err != nil {
		return nil, fmt.Errorf("create order: %w", err)
	}

	for _, li := range locked {
		_, err = tx.Exec(ctx, `
			INSERT INTO order_items (
				order_id, product_id, variant_id, product_name, product_slug,
				sku, size, color, image_url, unit_price, quantity, line_total
			) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
		`, orderID, li.ProductID, li.VariantID, li.ProductName, li.ProductSlug,
			li.SKU, li.Size, li.Color, li.ImageURL, li.UnitPrice, li.Quantity, li.LineTotal)
		if err != nil {
			return nil, fmt.Errorf("insert order item: %w", err)
		}

		var stockAfter int
		err = tx.QueryRow(ctx, `
			UPDATE product_variants
			SET stock_quantity = stock_quantity - $1, updated_at = NOW()
			WHERE id = $2 AND stock_quantity >= $1
			RETURNING stock_quantity
		`, li.Quantity, li.VariantID).Scan(&stockAfter)
		if err != nil {
			return nil, fmt.Errorf("insufficient stock for %s", li.ProductName)
		}

		_, err = tx.Exec(ctx, `
			INSERT INTO inventory_movements (variant_id, user_id, order_id, delta, stock_after, reason, notes)
			VALUES ($1, $2, $3, $4, $5, 'order_placed', $6)
		`, li.VariantID, in.UserID, orderID, -li.Quantity, stockAfter, "Order "+orderNumber)
		if err != nil {
			return nil, err
		}
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO order_status_history (order_id, status, note, changed_by)
		VALUES ($1, 'pending', 'Order placed', $2)
	`, orderID, in.UserID)
	if err != nil {
		return nil, err
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO payments (order_id, provider, amount, status, provider_reference)
		VALUES ($1, $2, $3, $4, $5)
	`, orderID, in.PaymentMethod, totalAmount, paymentStatus, in.TransactionReference)
	if err != nil {
		return nil, err
	}

	if couponID != nil {
		_, _ = tx.Exec(ctx, `UPDATE coupons SET used_count = used_count + 1 WHERE id = $1`, *couponID)
		_, _ = tx.Exec(ctx, `
			INSERT INTO coupon_redemptions (coupon_id, order_id, user_id, discount_amount)
			VALUES ($1, $2, $3, $4)
		`, *couponID, orderID, in.UserID, discountAmount)
	}

	if cartID != "" {
		_, _ = tx.Exec(ctx, `DELETE FROM cart_items WHERE cart_id = $1`, cartID)
		_, _ = tx.Exec(ctx, `UPDATE carts SET coupon_code = NULL, updated_at = NOW() WHERE id = $1`, cartID)
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return r.GetOrderByID(ctx, orderID, false)
}

func (r *OrderRepo) GetOrderByID(ctx context.Context, orderID string, includeInternal bool) (*models.Order, error) {
	var o models.Order
	err := r.pool.QueryRow(ctx, `
		SELECT id, order_number, user_id, customer_name, customer_phone, customer_email,
		       district, area, delivery_address, delivery_instructions, order_notes, internal_notes,
		       tracking_number, coupon_code, subtotal, discount_amount, delivery_charge, total_amount,
		       payment_method, payment_status, transaction_reference, order_status, created_at, updated_at
		FROM orders WHERE id = $1
	`, orderID).Scan(
		&o.ID, &o.OrderNumber, &o.UserID, &o.CustomerName, &o.CustomerPhone, &o.CustomerEmail,
		&o.District, &o.Area, &o.DeliveryAddress, &o.DeliveryInstructions, &o.OrderNotes, &o.InternalNotes,
		&o.TrackingNumber, &o.CouponCode, &o.Subtotal, &o.DiscountAmount, &o.DeliveryCharge, &o.TotalAmount,
		&o.PaymentMethod, &o.PaymentStatus, &o.TransactionReference, &o.OrderStatus, &o.CreatedAt, &o.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}
	if !includeInternal {
		o.InternalNotes = ""
	}
	_ = r.hydrateOrder(ctx, &o)
	return &o, nil
}

func (r *OrderRepo) GetOrderByNumber(ctx context.Context, orderNumber string) (*models.Order, error) {
	var id string
	err := r.pool.QueryRow(ctx, `SELECT id FROM orders WHERE UPPER(order_number) = UPPER($1)`, strings.TrimSpace(orderNumber)).Scan(&id)
	if err != nil {
		return nil, err
	}
	return r.GetOrderByID(ctx, id, false)
}

func (r *OrderRepo) hydrateOrder(ctx context.Context, o *models.Order) error {
	itemRows, err := r.pool.Query(ctx, `
		SELECT id, order_id, product_id, variant_id, product_name, product_slug,
		       sku, size, color, image_url, unit_price, quantity, line_total
		FROM order_items WHERE order_id = $1 ORDER BY created_at ASC
	`, o.ID)
	if err == nil {
		defer itemRows.Close()
		for itemRows.Next() {
			var it models.OrderItem
			if itemRows.Scan(&it.ID, &it.OrderID, &it.ProductID, &it.VariantID, &it.ProductName, &it.ProductSlug, &it.SKU, &it.Size, &it.Color, &it.ImageURL, &it.UnitPrice, &it.Quantity, &it.LineTotal) == nil {
				o.Items = append(o.Items, it)
			}
		}
	}

	histRows, err := r.pool.Query(ctx, `
		SELECT id, order_id, status, note, changed_by, created_at
		FROM order_status_history WHERE order_id = $1 ORDER BY created_at DESC
	`, o.ID)
	if err == nil {
		defer histRows.Close()
		for histRows.Next() {
			var h models.OrderStatusHistory
			if histRows.Scan(&h.ID, &h.OrderID, &h.Status, &h.Note, &h.ChangedBy, &h.CreatedAt) == nil {
				o.StatusHistory = append(o.StatusHistory, h)
			}
		}
	}
	return nil
}

func (r *OrderRepo) ListUserOrders(ctx context.Context, userID string) ([]models.Order, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT id, order_number, user_id, customer_name, customer_phone, customer_email,
		       district, area, delivery_address, delivery_instructions, order_notes,
		       tracking_number, coupon_code, subtotal, discount_amount, delivery_charge, total_amount,
		       payment_method, payment_status, transaction_reference, order_status, created_at, updated_at
		FROM orders WHERE user_id = $1 ORDER BY created_at DESC
	`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]models.Order, 0)
	for rows.Next() {
		var o models.Order
		if err := rows.Scan(
			&o.ID, &o.OrderNumber, &o.UserID, &o.CustomerName, &o.CustomerPhone, &o.CustomerEmail,
			&o.District, &o.Area, &o.DeliveryAddress, &o.DeliveryInstructions, &o.OrderNotes,
			&o.TrackingNumber, &o.CouponCode, &o.Subtotal, &o.DiscountAmount, &o.DeliveryCharge, &o.TotalAmount,
			&o.PaymentMethod, &o.PaymentStatus, &o.TransactionReference, &o.OrderStatus, &o.CreatedAt, &o.UpdatedAt,
		); err != nil {
			return nil, err
		}
		items = append(items, o)
	}
	for i := range items {
		_ = r.hydrateOrder(ctx, &items[i])
	}
	return items, nil
}
