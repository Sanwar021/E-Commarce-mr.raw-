package routes

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgxpool"
	"mr-raw420/api/internal/config"
	"mr-raw420/api/internal/handlers"
	"mr-raw420/api/internal/middleware"
	"mr-raw420/api/internal/repositories"
	"mr-raw420/api/internal/storage"
)

func SetupRouter(pool *pgxpool.Pool, cfg *config.Config, store storage.Storage) *gin.Engine {
	if cfg.AppEnv == "production" {
		gin.SetMode(gin.ReleaseMode)
	}
	r := gin.New()
	r.Use(gin.Recovery())
	r.Use(middleware.RequestID())
	r.Use(middleware.SecurityHeaders(cfg))
	r.Use(middleware.Logger())
	r.Use(middleware.CORS(cfg))
	r.Use(middleware.SessionLoader(pool))

	// Serve uploaded images strictly as non-executable static content
	uploadsGroup := r.Group("/uploads", func(c *gin.Context) {
		c.Writer.Header().Set("X-Content-Type-Options", "nosniff")
		c.Writer.Header().Set("Content-Security-Policy", "default-src 'none'")
		c.Next()
	})
	uploadsGroup.Static("/", cfg.UploadDir)

	r.GET("/health", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"status": "ok", "service": "mr-raw420-api"})
	})
	r.GET("/ready", func(c *gin.Context) {
		if err := pool.Ping(c.Request.Context()); err != nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{"status": "not_ready"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"status": "ready"})
	})

	catalogRepo := repositories.NewCatalogRepo(pool)
	orderRepo := repositories.NewOrderRepo(pool)

	authH := handlers.NewAuthHandler(pool, cfg, orderRepo)
	catalogH := handlers.NewCatalogHandler(pool, catalogRepo)
	shopH := handlers.NewShopHandler(pool, cfg, orderRepo)
	adminH := handlers.NewAdminHandler(pool, cfg, catalogRepo, orderRepo, store)

	// Endpoint-specific rate limiters (ISO/IEC 27002:2022 §8.5, §8.6)
	loginLimiter := middleware.NewRateLimiter(12, 1*time.Minute)
	checkoutLimiter := middleware.NewRateLimiter(10, 1*time.Minute)
	trackLimiter := middleware.NewRateLimiter(20, 1*time.Minute)
	newsletterLimiter := middleware.NewRateLimiter(5, 1*time.Minute)

	const jsonMaxBytes int64 = 1 << 20 // 1 MiB

	v1 := r.Group("/api/v1")
	{
		// Auth
		auth := v1.Group("/auth", middleware.MaxBodySize(jsonMaxBytes))
		{
			auth.POST("/register", loginLimiter.Middleware(), authH.Register)
			auth.POST("/login", loginLimiter.Middleware(), authH.Login)
			auth.POST("/logout", authH.Logout)
			auth.GET("/me", authH.Me)
			auth.POST("/forgot-password", loginLimiter.Middleware(), authH.ForgotPassword)
		}

		// Public Catalog
		v1.GET("/categories", catalogH.ListCategories)
		v1.GET("/categories/:slug", catalogH.GetCategory)
		v1.GET("/products", catalogH.ListProducts)
		v1.GET("/products/:slug", catalogH.GetProduct)
		v1.GET("/search/suggestions", catalogH.SearchSuggestions)
		v1.GET("/banners", catalogH.ListBanners)
		v1.GET("/campaigns", catalogH.ListCampaigns)
		v1.GET("/campaigns/:slug", catalogH.GetCampaign)
		v1.GET("/settings", catalogH.GetPublicSettings)
		v1.POST("/newsletter", middleware.MaxBodySize(jsonMaxBytes), newsletterLimiter.Middleware(), catalogH.SubscribeNewsletter)
		v1.POST("/coupons/validate", middleware.MaxBodySize(jsonMaxBytes), trackLimiter.Middleware(), shopH.ValidateCouponPublic)

		// Cart & Guest Checkout
		cart := v1.Group("/cart", middleware.MaxBodySize(jsonMaxBytes))
		{
			cart.GET("", shopH.GetCart)
			cart.POST("/items", shopH.AddToCart)
			cart.PATCH("/items/:itemId", shopH.UpdateCartItem)
			cart.DELETE("/items/:itemId", shopH.RemoveCartItem)
			cart.POST("/coupon", shopH.ApplyCoupon)
		}
		v1.POST("/checkout", middleware.MaxBodySize(jsonMaxBytes), checkoutLimiter.Middleware(), shopH.Checkout)
		v1.GET("/orders/track", trackLimiter.Middleware(), shopH.TrackOrder)

		// Authenticated Customer
		cust := v1.Group("", middleware.RequireAuth(), middleware.RequireCSRF(), middleware.MaxBodySize(jsonMaxBytes))
		{
			cust.PATCH("/customers/profile", authH.UpdateProfile)
			cust.GET("/customers/addresses", authH.ListAddresses)
			cust.POST("/customers/addresses", authH.CreateAddress)
			cust.DELETE("/customers/addresses/:id", authH.DeleteAddress)
			cust.GET("/orders", shopH.ListMyOrders)
			cust.GET("/orders/:orderNumber", shopH.GetMyOrder)
			cust.GET("/wishlist", shopH.GetWishlist)
			cust.POST("/wishlist/toggle", shopH.ToggleWishlist)
			cust.POST("/products/:id/reviews", catalogH.CreateReview)
		}

		// Admin Panel — Granular RBAC (ISO/IEC 27002:2022 §5.3, §5.15, §8.2, §8.3)
		admin := v1.Group("/admin", middleware.RequireAdmin(), middleware.RequireCSRF())
		{
			admin.GET("/dashboard", adminH.Dashboard)
			admin.POST("/uploads", middleware.MaxBodySize(cfg.MaxUploadBytes+jsonMaxBytes), middleware.RequireAdmin("super_admin", "admin", "inventory_manager", "content_manager"), adminH.UploadImage)

			invRoles := middleware.RequireAdmin("super_admin", "admin", "inventory_manager")
			admin.GET("/products", middleware.MaxBodySize(jsonMaxBytes), invRoles, adminH.ListProducts)
			admin.POST("/products", middleware.MaxBodySize(jsonMaxBytes), invRoles, adminH.CreateProduct)
			admin.PUT("/products/:id", middleware.MaxBodySize(jsonMaxBytes), invRoles, adminH.UpdateProduct)
			admin.DELETE("/products/:id", invRoles, adminH.DeleteProduct)

			admin.GET("/categories", invRoles, adminH.ListCategories)
			admin.POST("/categories", middleware.MaxBodySize(jsonMaxBytes), invRoles, adminH.CreateCategory)
			admin.PUT("/categories/:id", middleware.MaxBodySize(jsonMaxBytes), invRoles, adminH.UpdateCategory)

			admin.GET("/inventory", invRoles, adminH.ListInventory)
			admin.POST("/inventory/:variantId/adjust", middleware.MaxBodySize(jsonMaxBytes), invRoles, adminH.AdjustStock)

			orderRoles := middleware.RequireAdmin("super_admin", "admin", "order_manager")
			admin.GET("/orders", orderRoles, adminH.ListOrders)
			admin.GET("/orders/:id", orderRoles, adminH.GetOrder)
			admin.PATCH("/orders/:id", middleware.MaxBodySize(jsonMaxBytes), orderRoles, adminH.UpdateOrderStatus)
			admin.GET("/customers", orderRoles, adminH.ListCustomers)

			contentRoles := middleware.RequireAdmin("super_admin", "admin", "content_manager")
			admin.GET("/coupons", contentRoles, adminH.ListCoupons)
			admin.POST("/coupons", middleware.MaxBodySize(jsonMaxBytes), contentRoles, adminH.CreateCoupon)
			admin.DELETE("/coupons/:id", contentRoles, adminH.DeleteCoupon)

			admin.GET("/banners", contentRoles, adminH.ListBanners)
			admin.POST("/banners", middleware.MaxBodySize(jsonMaxBytes), contentRoles, adminH.CreateBanner)
			admin.DELETE("/banners/:id", contentRoles, adminH.DeleteBanner)

			admin.GET("/campaigns", contentRoles, adminH.ListCampaigns)
			admin.POST("/campaigns", middleware.MaxBodySize(jsonMaxBytes), contentRoles, adminH.UpsertCampaign)
			admin.DELETE("/campaigns/:id", contentRoles, adminH.DeleteCampaign)

			admin.GET("/reviews", contentRoles, adminH.ListReviews)
			admin.PATCH("/reviews/:id", middleware.MaxBodySize(jsonMaxBytes), contentRoles, adminH.UpdateReviewApproval)

			superRoles := middleware.RequireAdmin("super_admin", "admin")
			admin.GET("/settings", superRoles, adminH.GetSettings)
			admin.PUT("/settings/:key", middleware.MaxBodySize(jsonMaxBytes), superRoles, adminH.UpdateSetting)
			admin.GET("/audit-logs", superRoles, adminH.ListAuditLogs)
		}
	}

	return r
}
