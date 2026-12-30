package models

import "time"

type User struct {
	ID            string     `json:"id"`
	FullName      string     `json:"fullName"`
	Email         string     `json:"email"`
	Phone         string     `json:"phone"`
	PasswordHash  string     `json:"-"`
	IsActive      bool       `json:"isActive"`
	EmailVerified bool       `json:"emailVerified"`
	Roles         []string   `json:"roles"`
	LastLoginAt   *time.Time `json:"lastLoginAt,omitempty"`
	CreatedAt     time.Time  `json:"createdAt"`
	UpdatedAt     time.Time  `json:"updatedAt"`
}

type Address struct {
	ID            string    `json:"id"`
	UserID        string    `json:"userId"`
	Label         string    `json:"label"`
	FullName      string    `json:"fullName"`
	Phone         string    `json:"phone"`
	District      string    `json:"district"`
	Area          string    `json:"area"`
	StreetAddress string    `json:"streetAddress"`
	IsDefault     bool      `json:"isDefault"`
	CreatedAt     time.Time `json:"createdAt"`
	UpdatedAt     time.Time `json:"updatedAt"`
}

type Category struct {
	ID           string    `json:"id"`
	ParentID     *string   `json:"parentId,omitempty"`
	Name         string    `json:"name"`
	Slug         string    `json:"slug"`
	GroupName    string    `json:"groupName"`
	Description  string    `json:"description"`
	ImageURL     string    `json:"imageUrl"`
	SortOrder    int       `json:"sortOrder"`
	IsActive     bool      `json:"isActive"`
	ProductCount int       `json:"productCount,omitempty"`
	CreatedAt    time.Time `json:"createdAt"`
	UpdatedAt    time.Time `json:"updatedAt"`
}

type ProductImage struct {
	ID        string `json:"id"`
	ProductID string `json:"productId"`
	URL       string `json:"url"`
	AltText   string `json:"altText"`
	Color     string `json:"color,omitempty"`
	SortOrder int    `json:"sortOrder"`
	IsPrimary bool   `json:"isPrimary"`
}

type ProductVariant struct {
	ID                string   `json:"id"`
	ProductID         string   `json:"productId"`
	SKU               string   `json:"sku"`
	Size              string   `json:"size"`
	Color             string   `json:"color"`
	ColorHex          string   `json:"colorHex"`
	PriceOverride     *float64 `json:"priceOverride,omitempty"`
	StockQuantity     int      `json:"stockQuantity"`
	LowStockThreshold int      `json:"lowStockThreshold"`
	IsActive          bool     `json:"isActive"`
}

type Product struct {
	ID               string            `json:"id"`
	CategoryID       string            `json:"categoryId"`
	CategoryName     string            `json:"categoryName,omitempty"`
	CategorySlug     string            `json:"categorySlug,omitempty"`
	CategoryGroup    string            `json:"categoryGroup,omitempty"`
	CampaignSlug     string            `json:"campaignSlug,omitempty"`
	Name             string            `json:"name"`
	Slug             string            `json:"slug"`
	SKU              string            `json:"sku"`
	Brand            string            `json:"brand"`
	ShortDescription string            `json:"shortDescription"`
	Description      string            `json:"description"`
	RegularPrice     float64           `json:"regularPrice"`
	SalePrice        *float64          `json:"salePrice,omitempty"`
	Status           string            `json:"status"`
	IsFeatured       bool              `json:"isFeatured"`
	IsNewArrival     bool              `json:"isNewArrival"`
	IsBestSeller     bool              `json:"isBestSeller"`
	Material         string            `json:"material"`
	CareInstructions string            `json:"careInstructions"`
	Specifications   map[string]any    `json:"specifications"`
	SEOTitle         string            `json:"seoTitle"`
	SEODescription   string            `json:"seoDescription"`
	Images           []ProductImage    `json:"images"`
	Variants         []ProductVariant  `json:"variants"`
	TotalStock       int               `json:"totalStock"`
	AvgRating        float64           `json:"avgRating"`
	ReviewCount      int               `json:"reviewCount"`
	CreatedAt        time.Time         `json:"createdAt"`
	UpdatedAt        time.Time         `json:"updatedAt"`
}

type CartItemView struct {
	ID          string   `json:"id"`
	ProductID   string   `json:"productId"`
	ProductName string   `json:"productName"`
	ProductSlug string   `json:"productSlug"`
	VariantID   string   `json:"variantId"`
	SKU         string   `json:"sku"`
	Size        string   `json:"size"`
	Color       string   `json:"color"`
	ColorHex    string   `json:"colorHex"`
	ImageURL    string   `json:"imageUrl"`
	UnitPrice   float64  `json:"unitPrice"`
	RegularPrice float64 `json:"regularPrice"`
	Quantity    int      `json:"quantity"`
	Stock       int      `json:"stock"`
	LineTotal   float64  `json:"lineTotal"`
}

type CartSummary struct {
	ID             string         `json:"id"`
	Items          []CartItemView `json:"items"`
	ItemCount      int            `json:"itemCount"`
	Subtotal       float64        `json:"subtotal"`
	CouponCode     string         `json:"couponCode,omitempty"`
	DiscountAmount float64        `json:"discountAmount"`
	Total          float64        `json:"total"`
}

type Coupon struct {
	ID                string     `json:"id"`
	Code              string     `json:"code"`
	Description       string     `json:"description"`
	DiscountType      string     `json:"discountType"`
	DiscountValue     float64    `json:"discountValue"`
	MinOrderAmount    float64    `json:"minOrderAmount"`
	MaxDiscountAmount *float64   `json:"maxDiscountAmount,omitempty"`
	UsageLimit        *int       `json:"usageLimit,omitempty"`
	UsedCount         int        `json:"usedCount"`
	StartsAt          *time.Time `json:"startsAt,omitempty"`
	ExpiresAt         *time.Time `json:"expiresAt,omitempty"`
	IsActive          bool       `json:"isActive"`
	CreatedAt         time.Time  `json:"createdAt"`
}

type OrderItem struct {
	ID          string  `json:"id"`
	OrderID     string  `json:"orderId"`
	ProductID   *string `json:"productId,omitempty"`
	VariantID   *string `json:"variantId,omitempty"`
	ProductName string  `json:"productName"`
	ProductSlug string  `json:"productSlug"`
	SKU         string  `json:"sku"`
	Size        string  `json:"size"`
	Color       string  `json:"color"`
	ImageURL    string  `json:"imageUrl"`
	UnitPrice   float64 `json:"unitPrice"`
	Quantity    int     `json:"quantity"`
	LineTotal   float64 `json:"lineTotal"`
}

type OrderStatusHistory struct {
	ID        string    `json:"id"`
	OrderID   string    `json:"orderId"`
	Status    string    `json:"status"`
	Note      string    `json:"note"`
	ChangedBy *string   `json:"changedBy,omitempty"`
	CreatedAt time.Time `json:"createdAt"`
}

type Order struct {
	ID                   string               `json:"id"`
	OrderNumber          string               `json:"orderNumber"`
	UserID               *string              `json:"userId,omitempty"`
	CustomerName         string               `json:"customerName"`
	CustomerPhone        string               `json:"customerPhone"`
	CustomerEmail        string               `json:"customerEmail"`
	District             string               `json:"district"`
	Area                 string               `json:"area"`
	DeliveryAddress      string               `json:"deliveryAddress"`
	DeliveryInstructions string               `json:"deliveryInstructions"`
	OrderNotes           string               `json:"orderNotes"`
	InternalNotes        string               `json:"internalNotes,omitempty"`
	TrackingNumber       string               `json:"trackingNumber"`
	CouponCode           string               `json:"couponCode"`
	Subtotal             float64              `json:"subtotal"`
	DiscountAmount       float64              `json:"discountAmount"`
	DeliveryCharge       float64              `json:"deliveryCharge"`
	TotalAmount          float64              `json:"totalAmount"`
	PaymentMethod        string               `json:"paymentMethod"`
	PaymentStatus        string               `json:"paymentStatus"`
	TransactionReference string               `json:"transactionReference"`
	OrderStatus          string               `json:"orderStatus"`
	Items                []OrderItem          `json:"items,omitempty"`
	StatusHistory        []OrderStatusHistory `json:"statusHistory,omitempty"`
	CreatedAt            time.Time            `json:"createdAt"`
	UpdatedAt            time.Time            `json:"updatedAt"`
}

type Review struct {
	ID                 string    `json:"id"`
	ProductID          string    `json:"productId"`
	ProductName        string    `json:"productName,omitempty"`
	UserID             string    `json:"userId"`
	UserName           string    `json:"userName,omitempty"`
	OrderID            *string   `json:"orderId,omitempty"`
	Rating             int       `json:"rating"`
	Title              string    `json:"title"`
	Comment            string    `json:"comment"`
	IsVerifiedPurchase bool      `json:"isVerifiedPurchase"`
	IsApproved         bool      `json:"isApproved"`
	CreatedAt          time.Time `json:"createdAt"`
}

type Banner struct {
	ID                string    `json:"id"`
	Title             string    `json:"title"`
	Subtitle          string    `json:"subtitle"`
	CTALabel          string    `json:"ctaLabel"`
	CTAHref           string    `json:"ctaHref"`
	SecondaryCTALabel string    `json:"secondaryCtaLabel"`
	SecondaryCTAHref  string    `json:"secondaryCtaHref"`
	ImageURL          string    `json:"imageUrl"`
	Placement         string    `json:"placement"`
	SortOrder         int       `json:"sortOrder"`
	IsActive          bool      `json:"isActive"`
	CreatedAt         time.Time `json:"createdAt"`
}

type InventoryMovement struct {
	ID          string    `json:"id"`
	VariantID   string    `json:"variantId"`
	ProductName string    `json:"productName,omitempty"`
	SKU         string    `json:"sku,omitempty"`
	Size        string    `json:"size,omitempty"`
	Color       string    `json:"color,omitempty"`
	UserID      *string   `json:"userId,omitempty"`
	OrderID     *string   `json:"orderId,omitempty"`
	Delta       int       `json:"delta"`
	StockAfter  int       `json:"stockAfter"`
	Reason      string    `json:"reason"`
	Notes       string    `json:"notes"`
	CreatedAt   time.Time `json:"createdAt"`
}

type PaginatedResponse[T any] struct {
	Items      []T `json:"items"`
	Page       int `json:"page"`
	PageSize   int `json:"pageSize"`
	TotalItems int `json:"totalItems"`
	TotalPages int `json:"totalPages"`
}

type AuditLogEntry struct {
	ID           string    `json:"id"`
	ActorEmail   string    `json:"actorEmail"`
	Action       string    `json:"action"`
	ResourceType string    `json:"resourceType"`
	ResourceID   string    `json:"resourceId"`
	Details      any       `json:"details"`
	IPAddress    string    `json:"ipAddress"`
	CreatedAt    time.Time `json:"createdAt"`
}

type DashboardStats struct {
	TotalRevenue    float64          `json:"totalRevenue"`
	TotalOrders     int              `json:"totalOrders"`
	PendingOrders   int              `json:"pendingOrders"`
	DeliveredOrders int              `json:"deliveredOrders"`
	TotalCustomers  int              `json:"totalCustomers"`
	TotalProducts   int              `json:"totalProducts"`
	LowStockCount   int              `json:"lowStockCount"`
	ActiveCampaigns int              `json:"activeCampaigns"`
	TotalAuditLogs  int              `json:"totalAuditLogs"`
	RecentOrders    []Order          `json:"recentOrders"`
	LowStockItems   []LowStockItem   `json:"lowStockItems"`
	TopProducts     []TopProductStat `json:"topProducts"`
	SalesByDay      []DailySaleStat  `json:"salesByDay"`
	RecentActivity  []AuditLogEntry  `json:"recentActivity"`
}

type LowStockItem struct {
	VariantID     string `json:"variantId"`
	ProductID     string `json:"productId"`
	ProductName   string `json:"productName"`
	SKU           string `json:"sku"`
	Size          string `json:"size"`
	Color         string `json:"color"`
	StockQuantity int    `json:"stockQuantity"`
	Threshold     int    `json:"threshold"`
}

type TopProductStat struct {
	ProductID   string  `json:"productId"`
	ProductName string  `json:"productName"`
	UnitsSold   int     `json:"unitsSold"`
	Revenue     float64 `json:"revenue"`
}

type DailySaleStat struct {
	Date    string  `json:"date"`
	Orders  int     `json:"orders"`
	Revenue float64 `json:"revenue"`
}

type DeliveryConfig struct {
	InsideDhakaCharge  float64 `json:"insideDhakaCharge"`
	OutsideDhakaCharge float64 `json:"outsideDhakaCharge"`
	FreeDeliveryAbove  float64 `json:"freeDeliveryAbove"`
	InsideDhakaETA     string  `json:"insideDhakaEta"`
	OutsideDhakaETA    string  `json:"outsideDhakaEta"`
}

type Campaign struct {
	ID                 string     `json:"id"`
	Slug               string     `json:"slug"`
	Title              string     `json:"title"`
	Headline           string     `json:"headline"`
	Subtitle           string     `json:"subtitle"`
	BadgeLabel         string     `json:"badgeLabel"`
	ImageURL           string     `json:"imageUrl"`
	CTALabel           string     `json:"ctaLabel"`
	CTAHref            string     `json:"ctaHref"`
	DiscountPercent    *float64   `json:"discountPercent,omitempty"`
	EligibleCategories []string   `json:"eligibleCategories"`
	StartsAt           *time.Time `json:"startsAt,omitempty"`
	EndsAt             *time.Time `json:"endsAt,omitempty"`
	IsActive           bool       `json:"isActive"`
	SortOrder          int        `json:"sortOrder"`
	CreatedAt          time.Time  `json:"createdAt"`
}
