package middleware

import (
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"log/slog"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"mr-raw420/api/internal/config"
	"mr-raw420/api/internal/models"
	"mr-raw420/api/internal/validators"
)

const (
	SessionCookieName = "mr420_session"
	CSRFCookieName    = "mr420_csrf"
	GuestCartCookie   = "mr420_guest_cart"
	CtxUserKey        = "auth_user"
	CtxSessionIDKey   = "auth_session_id"
	CtxCSRFKey        = "auth_csrf"
	CtxRequestIDKey   = "request_id"
)

func HashToken(raw string) string {
	sum := sha256.Sum256([]byte(raw))
	return hex.EncodeToString(sum[:])
}

func RequestID() gin.HandlerFunc {
	return func(c *gin.Context) {
		id := c.GetHeader("X-Request-ID")
		if id == "" || len(id) > 64 {
			id = uuid.NewString()
		}
		c.Set(CtxRequestIDKey, id)
		c.Writer.Header().Set("X-Request-ID", id)
		c.Next()
	}
}

// SecurityHeaders applies defense-in-depth HTTP headers (ISO/IEC 27002:2022 §8.9, §8.20, §8.26).
func SecurityHeaders(cfg *config.Config) gin.HandlerFunc {
	return func(c *gin.Context) {
		h := c.Writer.Header()
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("X-Frame-Options", "DENY")
		h.Set("Referrer-Policy", "strict-origin-when-cross-origin")
		h.Set("X-XSS-Protection", "0")
		h.Set("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
		h.Set("Cross-Origin-Opener-Policy", "same-origin")
		h.Set("Cross-Origin-Resource-Policy", "cross-origin")
		h.Set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
		if cfg.AppEnv == "production" || cfg.CookieSecure {
			h.Set("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
		}
		if strings.HasPrefix(c.Request.URL.Path, "/api/") {
			h.Set("Cache-Control", "no-store")
			h.Set("Pragma", "no-cache")
		}
		c.Next()
	}
}

// MaxBodySize limits request payloads to mitigate oversized request DoS (ISO/IEC 27002:2022 §8.6, §8.28).
func MaxBodySize(maxBytes int64) gin.HandlerFunc {
	return func(c *gin.Context) {
		if c.Request.Body != nil {
			c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxBytes)
		}
		c.Next()
	}
}

// LogSecurityEvent writes structured security telemetry without secrets or raw PII (ISO/IEC 27002:2022 §8.15).
func LogSecurityEvent(event string, attrs ...any) {
	base := []any{"category", "security", "event", event}
	slog.Info("security_event", append(base, attrs...)...)
}

func Logger() gin.HandlerFunc {
	return func(c *gin.Context) {
		start := time.Now()
		c.Next()
		slog.Info("http_request",
			"request_id", c.GetString(CtxRequestIDKey),
			"method", c.Request.Method,
			"path", c.Request.URL.Path,
			"status", c.Writer.Status(),
			"latency_ms", time.Since(start).Milliseconds(),
			"ip", c.ClientIP(),
		)
	}
}

func CORS(cfg *config.Config) gin.HandlerFunc {
	return cors.New(cors.Config{
		AllowOrigins:     cfg.AllowedOrigins,
		AllowMethods:     []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Accept", "X-CSRF-Token", "X-Request-ID", "Idempotency-Key"},
		ExposeHeaders:    []string{"X-Request-ID"},
		AllowCredentials: true,
		MaxAge:           12 * time.Hour,
	})
}

func SessionLoader(pool *pgxpool.Pool) gin.HandlerFunc {
	return func(c *gin.Context) {
		rawToken, err := c.Cookie(SessionCookieName)
		if err != nil || rawToken == "" || len(rawToken) > 256 {
			c.Next()
			return
		}
		tokenHash := HashToken(rawToken)
		var sessionID, userID, csrfToken string
		err = pool.QueryRow(c.Request.Context(), `
			SELECT s.id, s.user_id, s.csrf_token
			FROM user_sessions s
			JOIN users u ON u.id = s.user_id
			WHERE s.token_hash = $1
			  AND s.revoked_at IS NULL
			  AND s.expires_at > NOW()
			  AND u.is_active = TRUE
		`, tokenHash).Scan(&sessionID, &userID, &csrfToken)
		if err != nil {
			c.Next()
			return
		}

		var u models.User
		err = pool.QueryRow(c.Request.Context(), `
			SELECT id, full_name, email, phone, is_active, email_verified, last_login_at, created_at, updated_at
			FROM users WHERE id = $1
		`, userID).Scan(&u.ID, &u.FullName, &u.Email, &u.Phone, &u.IsActive, &u.EmailVerified, &u.LastLoginAt, &u.CreatedAt, &u.UpdatedAt)
		if err != nil {
			c.Next()
			return
		}

		rows, err := pool.Query(c.Request.Context(), `
			SELECT r.name FROM roles r
			JOIN user_roles ur ON ur.role_id = r.id
			WHERE ur.user_id = $1
		`, userID)
		if err == nil {
			defer rows.Close()
			for rows.Next() {
				var role string
				if rows.Scan(&role) == nil {
					u.Roles = append(u.Roles, role)
				}
			}
		}

		c.Set(CtxUserKey, &u)
		c.Set(CtxSessionIDKey, sessionID)
		c.Set(CtxCSRFKey, csrfToken)
		c.Next()
	}
}

func GetCurrentUser(c *gin.Context) *models.User {
	val, exists := c.Get(CtxUserKey)
	if !exists {
		return nil
	}
	u, _ := val.(*models.User)
	return u
}

func RequireAuth() gin.HandlerFunc {
	return func(c *gin.Context) {
		if GetCurrentUser(c) == nil {
			LogSecurityEvent("auth_required_denied", "path", c.Request.URL.Path, "ip", c.ClientIP())
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "Authentication required"})
			return
		}
		c.Next()
	}
}

// RequireAdmin enforces least-privilege RBAC on admin endpoints (ISO/IEC 27002:2022 §5.15, §8.2, §8.3).
func RequireAdmin(allowedRoles ...string) gin.HandlerFunc {
	if len(allowedRoles) == 0 {
		allowedRoles = []string{"super_admin", "admin", "order_manager", "inventory_manager", "content_manager"}
	}
	return func(c *gin.Context) {
		u := GetCurrentUser(c)
		if u == nil {
			LogSecurityEvent("admin_unauth_denied", "path", c.Request.URL.Path, "ip", c.ClientIP())
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "Authentication required"})
			return
		}
		if !validators.HasAnyRole(u.Roles, allowedRoles...) {
			LogSecurityEvent("admin_rbac_denied", "user_id", u.ID, "path", c.Request.URL.Path, "ip", c.ClientIP())
			c.AbortWithStatusJSON(http.StatusForbidden, gin.H{"error": "Insufficient permissions"})
			return
		}
		c.Next()
	}
}

// RequireCSRF compares CSRF tokens in constant time to prevent timing side-channels (ISO/IEC 27002:2022 §8.24).
func RequireCSRF() gin.HandlerFunc {
	return func(c *gin.Context) {
		switch c.Request.Method {
		case http.MethodGet, http.MethodHead, http.MethodOptions:
			c.Next()
			return
		}
		sessionCSRF := c.GetString(CtxCSRFKey)
		if sessionCSRF == "" {
			c.Next()
			return
		}
		header := strings.TrimSpace(c.GetHeader("X-CSRF-Token"))
		if header == "" || subtle.ConstantTimeCompare([]byte(header), []byte(sessionCSRF)) != 1 {
			LogSecurityEvent("csrf_rejected", "path", c.Request.URL.Path, "ip", c.ClientIP())
			c.AbortWithStatusJSON(http.StatusForbidden, gin.H{"error": "Invalid or missing CSRF token"})
			return
		}
		c.Next()
	}
}

type rateEntry struct {
	count   int
	resetAt time.Time
}

type RateLimiter struct {
	mu      sync.Mutex
	entries map[string]*rateEntry
	limit   int
	window  time.Duration
}

func NewRateLimiter(limit int, window time.Duration) *RateLimiter {
	return &RateLimiter{
		entries: make(map[string]*rateEntry),
		limit:   limit,
		window:  window,
	}
}

func (rl *RateLimiter) Allow(key string) bool {
	now := time.Now()
	rl.mu.Lock()
	defer rl.mu.Unlock()

	if len(rl.entries) > 5000 {
		for k, v := range rl.entries {
			if now.After(v.resetAt) {
				delete(rl.entries, k)
			}
		}
	}

	e, ok := rl.entries[key]
	if !ok || now.After(e.resetAt) {
		e = &rateEntry{count: 0, resetAt: now.Add(rl.window)}
		rl.entries[key] = e
	}
	e.count++
	return e.count <= rl.limit
}

func (rl *RateLimiter) Middleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		key := c.ClientIP() + ":" + c.FullPath()
		if !rl.Allow(key) {
			LogSecurityEvent("rate_limit_exceeded", "path", c.FullPath(), "ip", c.ClientIP())
			c.AbortWithStatusJSON(http.StatusTooManyRequests, gin.H{"error": "Too many requests. Please try again later."})
			return
		}
		c.Next()
	}
}

// LoginLockout implements progressive brute-force account lockout (ISO/IEC 27002:2022 §8.5).
type lockEntry struct {
	failures    int
	lockedUntil time.Time
	lastSeen    time.Time
}

type LoginLockout struct {
	mu          sync.Mutex
	entries     map[string]*lockEntry
	maxFailures int
	lockWindow  time.Duration
}

func NewLoginLockout(maxFailures int, lockWindow time.Duration) *LoginLockout {
	return &LoginLockout{
		entries:     make(map[string]*lockEntry),
		maxFailures: maxFailures,
		lockWindow:  lockWindow,
	}
}

func (l *LoginLockout) IsLocked(key string) (bool, time.Duration) {
	now := time.Now()
	l.mu.Lock()
	defer l.mu.Unlock()
	e, ok := l.entries[key]
	if !ok {
		return false, 0
	}
	if now.Before(e.lockedUntil) {
		return true, time.Until(e.lockedUntil)
	}
	return false, 0
}

func (l *LoginLockout) RecordFailure(key string) bool {
	now := time.Now()
	l.mu.Lock()
	defer l.mu.Unlock()

	if len(l.entries) > 5000 {
		for k, v := range l.entries {
			if now.Sub(v.lastSeen) > l.lockWindow*2 {
				delete(l.entries, k)
			}
		}
	}

	e, ok := l.entries[key]
	if !ok || (!e.lockedUntil.IsZero() && now.After(e.lockedUntil.Add(l.lockWindow))) || (e.lockedUntil.IsZero() && !e.lastSeen.IsZero() && now.Sub(e.lastSeen) > l.lockWindow) {
		e = &lockEntry{}
		l.entries[key] = e
	}
	e.failures++
	e.lastSeen = now
	if e.failures >= l.maxFailures {
		e.lockedUntil = now.Add(l.lockWindow)
		e.failures = 0
		return true
	}
	return false
}

func (l *LoginLockout) Reset(key string) {
	l.mu.Lock()
	delete(l.entries, key)
	l.mu.Unlock()
}
