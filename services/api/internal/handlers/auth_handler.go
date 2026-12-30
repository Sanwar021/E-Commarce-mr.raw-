package handlers

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/crypto/bcrypt"
	"mr-raw420/api/internal/config"
	"mr-raw420/api/internal/middleware"
	"mr-raw420/api/internal/models"
	"mr-raw420/api/internal/repositories"
	"mr-raw420/api/internal/validators"
)

type AuthHandler struct {
	pool      *pgxpool.Pool
	cfg       *config.Config
	orderRepo *repositories.OrderRepo
	lockout   *middleware.LoginLockout
}

func NewAuthHandler(pool *pgxpool.Pool, cfg *config.Config, orderRepo *repositories.OrderRepo) *AuthHandler {
	return &AuthHandler{
		pool:      pool,
		cfg:       cfg,
		orderRepo: orderRepo,
		lockout:   middleware.NewLoginLockout(5, 15*time.Minute),
	}
}

func randomHex(n int) string {
	b := make([]byte, n)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

func (h *AuthHandler) createSession(c *gin.Context, userID string) (string, error) {
	rawToken := randomHex(32)
	csrfToken := randomHex(24)
	tokenHash := middleware.HashToken(rawToken)
	expiresAt := time.Now().Add(h.cfg.SessionTTL)

	_, err := h.pool.Exec(c.Request.Context(), `
		INSERT INTO user_sessions (user_id, token_hash, csrf_token, user_agent, ip_address, expires_at)
		VALUES ($1, $2, $3, $4, $5, $6)
	`, userID, tokenHash, csrfToken, c.Request.UserAgent(), c.ClientIP(), expiresAt)
	if err != nil {
		return "", err
	}

	maxAge := int(h.cfg.SessionTTL.Seconds())
	http.SetCookie(c.Writer, &http.Cookie{
		Name:     middleware.SessionCookieName,
		Value:    rawToken,
		Path:     "/",
		Domain:   h.cfg.CookieDomain,
		MaxAge:   maxAge,
		HttpOnly: true,
		Secure:   h.cfg.CookieSecure,
		SameSite: http.SameSiteLaxMode,
	})
	http.SetCookie(c.Writer, &http.Cookie{
		Name:     middleware.CSRFCookieName,
		Value:    csrfToken,
		Path:     "/",
		Domain:   h.cfg.CookieDomain,
		MaxAge:   maxAge,
		HttpOnly: false,
		Secure:   h.cfg.CookieSecure,
		SameSite: http.SameSiteLaxMode,
	})
	return csrfToken, nil
}

func (h *AuthHandler) clearSessionCookies(c *gin.Context) {
	http.SetCookie(c.Writer, &http.Cookie{
		Name:     middleware.SessionCookieName,
		Value:    "",
		Path:     "/",
		Domain:   h.cfg.CookieDomain,
		MaxAge:   -1,
		HttpOnly: true,
		Secure:   h.cfg.CookieSecure,
		SameSite: http.SameSiteLaxMode,
	})
	http.SetCookie(c.Writer, &http.Cookie{
		Name:     middleware.CSRFCookieName,
		Value:    "",
		Path:     "/",
		Domain:   h.cfg.CookieDomain,
		MaxAge:   -1,
		HttpOnly: false,
		Secure:   h.cfg.CookieSecure,
		SameSite: http.SameSiteLaxMode,
	})
}

func (h *AuthHandler) Register(c *gin.Context) {
	var req struct {
		FullName string `json:"fullName"`
		Email    string `json:"email"`
		Phone    string `json:"phone"`
		Password string `json:"password"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request payload"})
		return
	}
	req.FullName = strings.TrimSpace(req.FullName)
	req.Email = strings.ToLower(strings.TrimSpace(req.Email))
	req.Phone = validators.NormalizeBDPhone(req.Phone)

	if len(req.FullName) < 2 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Full name is required"})
		return
	}
	if !validators.IsValidEmail(req.Email) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Please enter a valid email address"})
		return
	}
	if req.Phone != "" && !validators.IsValidBDPhone(req.Phone) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Please enter a valid Bangladesh phone number (e.g. 017XXXXXXXX)"})
		return
	}
	if err := validators.ValidatePassword(req.Password); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to process password"})
		return
	}

	var userID string
	err = h.pool.QueryRow(c.Request.Context(), `
		INSERT INTO users (full_name, email, phone, password_hash)
		VALUES ($1, $2, $3, $4)
		RETURNING id
	`, req.FullName, req.Email, req.Phone, string(hash)).Scan(&userID)
	if err != nil {
		c.JSON(http.StatusConflict, gin.H{"error": "An account with this email already exists"})
		return
	}

	_, _ = h.pool.Exec(c.Request.Context(), `
		INSERT INTO user_roles (user_id, role_id)
		SELECT $1, id FROM roles WHERE name = 'customer'
		ON CONFLICT DO NOTHING
	`, userID)

	csrfToken, err := h.createSession(c, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Account created but failed to start session"})
		return
	}

	if guestToken, err := c.Cookie(middleware.GuestCartCookie); err == nil && guestToken != "" {
		_ = h.orderRepo.MergeGuestCart(c.Request.Context(), userID, guestToken)
	}

	c.JSON(http.StatusCreated, gin.H{
		"user": gin.H{
			"id":       userID,
			"fullName": req.FullName,
			"email":    req.Email,
			"phone":    req.Phone,
			"roles":    []string{"customer"},
		},
		"csrfToken": csrfToken,
	})
}

func (h *AuthHandler) Login(c *gin.Context) {
	var req struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request payload"})
		return
	}
	req.Email = strings.ToLower(strings.TrimSpace(req.Email))
	lockKey := c.ClientIP() + ":" + req.Email
	if locked, remaining := h.lockout.IsLocked(lockKey); locked {
		middleware.LogSecurityEvent("login_blocked_lockout", "ip", c.ClientIP(), "email_masked", validators.MaskEmail(req.Email))
		mins := int(remaining.Minutes()) + 1
		c.JSON(http.StatusTooManyRequests, gin.H{"error": "Account temporarily locked due to repeated failed attempts. Try again in " + time.Duration(mins*int(time.Minute)).String() + "."})
		return
	}

	var u models.User
	err := h.pool.QueryRow(c.Request.Context(), `
		SELECT id, full_name, email, phone, password_hash, is_active, email_verified, created_at, updated_at
		FROM users WHERE email = $1
	`, req.Email).Scan(&u.ID, &u.FullName, &u.Email, &u.Phone, &u.PasswordHash, &u.IsActive, &u.EmailVerified, &u.CreatedAt, &u.UpdatedAt)
	if err != nil || !u.IsActive {
		justLocked := h.lockout.RecordFailure(lockKey)
		middleware.LogSecurityEvent("login_failed", "ip", c.ClientIP(), "email_masked", validators.MaskEmail(req.Email), "locked", justLocked)
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid email or password"})
		return
	}
	if err := bcrypt.CompareHashAndPassword([]byte(u.PasswordHash), []byte(req.Password)); err != nil {
		justLocked := h.lockout.RecordFailure(lockKey)
		middleware.LogSecurityEvent("login_failed", "ip", c.ClientIP(), "user_id", u.ID, "locked", justLocked)
		// Record failed login attempts on admin accounts in admin_audit_logs (never store password)
		var adminCheck int
		if qErr := h.pool.QueryRow(c.Request.Context(), `
			SELECT COUNT(*) FROM user_roles ur JOIN roles r ON r.id = ur.role_id
			WHERE ur.user_id = $1 AND r.name IN ('super_admin','admin','order_manager','inventory_manager','content_manager')
		`, u.ID).Scan(&adminCheck); qErr == nil && adminCheck > 0 {
			det, _ := json.Marshal(gin.H{"email": u.Email, "locked": justLocked})
			_, _ = h.pool.Exec(c.Request.Context(), `
				INSERT INTO admin_audit_logs (user_id, action, resource_type, resource_id, details, ip_address)
				VALUES ($1, 'admin.login_failed', 'auth', $2, $3, $4)
			`, u.ID, u.ID, det, c.ClientIP())
		}
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid email or password"})
		return
	}
	h.lockout.Reset(lockKey)

	// Rotate any previous active session bound to this cookie (ISO/IEC 27002:2022 §8.5)
	if prevSID := c.GetString(middleware.CtxSessionIDKey); prevSID != "" {
		_, _ = h.pool.Exec(c.Request.Context(), `UPDATE user_sessions SET revoked_at = NOW() WHERE id = $1`, prevSID)
	}
	middleware.LogSecurityEvent("login_succeeded", "user_id", u.ID, "ip", c.ClientIP())

	rows, err := h.pool.Query(c.Request.Context(), `
		SELECT r.name FROM roles r JOIN user_roles ur ON ur.role_id = r.id WHERE ur.user_id = $1
	`, u.ID)
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var r string
			if rows.Scan(&r) == nil {
				u.Roles = append(u.Roles, r)
			}
		}
	}

	csrfToken, err := h.createSession(c, u.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create session"})
		return
	}

	_, _ = h.pool.Exec(c.Request.Context(), `UPDATE users SET last_login_at = NOW() WHERE id = $1`, u.ID)

	if validators.HasAnyRole(u.Roles, "super_admin", "admin", "order_manager", "inventory_manager", "content_manager") {
		det, _ := json.Marshal(gin.H{"email": u.Email, "roles": u.Roles, "userAgent": c.Request.UserAgent()})
		_, _ = h.pool.Exec(c.Request.Context(), `
			INSERT INTO admin_audit_logs (user_id, action, resource_type, resource_id, details, ip_address)
			VALUES ($1, 'admin.login', 'auth', $2, $3, $4)
		`, u.ID, u.ID, det, c.ClientIP())
	}

	if guestToken, err := c.Cookie(middleware.GuestCartCookie); err == nil && guestToken != "" {
		_ = h.orderRepo.MergeGuestCart(c.Request.Context(), u.ID, guestToken)
	}

	c.JSON(http.StatusOK, gin.H{
		"user":      u,
		"csrfToken": csrfToken,
	})
}

func (h *AuthHandler) Logout(c *gin.Context) {
	if u := middleware.GetCurrentUser(c); u != nil && validators.HasAnyRole(u.Roles, "super_admin", "admin", "order_manager", "inventory_manager", "content_manager") {
		det, _ := json.Marshal(gin.H{"email": u.Email})
		_, _ = h.pool.Exec(c.Request.Context(), `
			INSERT INTO admin_audit_logs (user_id, action, resource_type, resource_id, details, ip_address)
			VALUES ($1, 'admin.logout', 'auth', $2, $3, $4)
		`, u.ID, u.ID, det, c.ClientIP())
	}
	if sid := c.GetString(middleware.CtxSessionIDKey); sid != "" {
		_, _ = h.pool.Exec(c.Request.Context(), `UPDATE user_sessions SET revoked_at = NOW() WHERE id = $1`, sid)
	}
	h.clearSessionCookies(c)
	c.JSON(http.StatusOK, gin.H{"message": "Logged out"})
}

func (h *AuthHandler) Me(c *gin.Context) {
	u := middleware.GetCurrentUser(c)
	if u == nil {
		c.JSON(http.StatusOK, gin.H{"user": nil})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"user":      u,
		"csrfToken": c.GetString(middleware.CtxCSRFKey),
	})
}

func (h *AuthHandler) UpdateProfile(c *gin.Context) {
	u := middleware.GetCurrentUser(c)
	var req struct {
		FullName string `json:"fullName"`
		Phone    string `json:"phone"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request payload"})
		return
	}
	req.FullName = strings.TrimSpace(req.FullName)
	req.Phone = validators.NormalizeBDPhone(req.Phone)
	if len(req.FullName) < 2 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Full name is required"})
		return
	}
	if req.Phone != "" && !validators.IsValidBDPhone(req.Phone) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Please enter a valid Bangladesh phone number"})
		return
	}
	_, err := h.pool.Exec(c.Request.Context(), `
		UPDATE users SET full_name = $1, phone = $2, updated_at = NOW() WHERE id = $3
	`, req.FullName, req.Phone, u.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update profile"})
		return
	}
	u.FullName = req.FullName
	u.Phone = req.Phone
	c.JSON(http.StatusOK, gin.H{"user": u})
}

func (h *AuthHandler) ForgotPassword(c *gin.Context) {
	var req struct {
		Email string `json:"email"`
	}
	_ = c.ShouldBindJSON(&req)
	// Always respond neutrally to avoid email enumeration.
	email := strings.ToLower(strings.TrimSpace(req.Email))
	if validators.IsValidEmail(email) {
		var userID string
		if err := h.pool.QueryRow(c.Request.Context(), `SELECT id FROM users WHERE email = $1`, email).Scan(&userID); err == nil {
			raw := randomHex(24)
			_, _ = h.pool.Exec(c.Request.Context(), `
				INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
				VALUES ($1, $2, $3)
			`, userID, middleware.HashToken(raw), time.Now().Add(1*time.Hour))
		}
	}
	c.JSON(http.StatusOK, gin.H{
		"message": "If an account exists for that email, a password reset link will be sent when email delivery is configured.",
	})
}

func (h *AuthHandler) ListAddresses(c *gin.Context) {
	u := middleware.GetCurrentUser(c)
	rows, err := h.pool.Query(c.Request.Context(), `
		SELECT id, user_id, label, full_name, phone, district, area, street_address, is_default, created_at, updated_at
		FROM addresses WHERE user_id = $1 ORDER BY is_default DESC, created_at DESC
	`, u.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load addresses"})
		return
	}
	defer rows.Close()
	items := make([]models.Address, 0)
	for rows.Next() {
		var a models.Address
		if rows.Scan(&a.ID, &a.UserID, &a.Label, &a.FullName, &a.Phone, &a.District, &a.Area, &a.StreetAddress, &a.IsDefault, &a.CreatedAt, &a.UpdatedAt) == nil {
			items = append(items, a)
		}
	}
	c.JSON(http.StatusOK, gin.H{"items": items})
}

func (h *AuthHandler) CreateAddress(c *gin.Context) {
	u := middleware.GetCurrentUser(c)
	var req struct {
		Label         string `json:"label"`
		FullName      string `json:"fullName"`
		Phone         string `json:"phone"`
		District      string `json:"district"`
		Area          string `json:"area"`
		StreetAddress string `json:"streetAddress"`
		IsDefault     bool   `json:"isDefault"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request payload"})
		return
	}
	if !validators.IsValidBDPhone(req.Phone) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Valid Bangladesh phone number is required"})
		return
	}
	if strings.TrimSpace(req.FullName) == "" || strings.TrimSpace(req.District) == "" || strings.TrimSpace(req.StreetAddress) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Name, district, and street address are required"})
		return
	}
	if req.Label == "" {
		req.Label = "Home"
	}
	if req.IsDefault {
		_, _ = h.pool.Exec(c.Request.Context(), `UPDATE addresses SET is_default = FALSE WHERE user_id = $1`, u.ID)
	}
	var a models.Address
	err := h.pool.QueryRow(c.Request.Context(), `
		INSERT INTO addresses (user_id, label, full_name, phone, district, area, street_address, is_default)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
		RETURNING id, user_id, label, full_name, phone, district, area, street_address, is_default, created_at, updated_at
	`, u.ID, req.Label, req.FullName, validators.NormalizeBDPhone(req.Phone), req.District, req.Area, req.StreetAddress, req.IsDefault).Scan(
		&a.ID, &a.UserID, &a.Label, &a.FullName, &a.Phone, &a.District, &a.Area, &a.StreetAddress, &a.IsDefault, &a.CreatedAt, &a.UpdatedAt,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to save address"})
		return
	}
	c.JSON(http.StatusCreated, a)
}

func (h *AuthHandler) DeleteAddress(c *gin.Context) {
	u := middleware.GetCurrentUser(c)
	id := c.Param("id")
	if !validators.IsValidUUID(id) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid address ID"})
		return
	}
	_, err := h.pool.Exec(c.Request.Context(), `DELETE FROM addresses WHERE id = $1 AND user_id = $2`, id, u.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete address"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"deleted": true})
}
