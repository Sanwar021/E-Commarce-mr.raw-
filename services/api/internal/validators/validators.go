package validators

import (
	"fmt"
	"net/url"
	"regexp"
	"strings"
	"unicode"

	"github.com/google/uuid"
)

var (
	emailRegex   = regexp.MustCompile(`^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$`)
	bdPhoneRegex = regexp.MustCompile(`^(?:\+?88)?01[3-9]\d{8}$`)
	nonSlugRegex = regexp.MustCompile(`[^a-z0-9]+`)
)

// commonWeakPasswords blocks trivial credentials (ISO/IEC 27002:2022 §5.17 / §8.5).
var commonWeakPasswords = map[string]struct{}{
	"password": {}, "password1": {}, "password123": {}, "12345678": {},
	"123456789": {}, "1234567890": {}, "qwerty123": {}, "admin123": {},
	"letmein1": {}, "welcome1": {}, "mrraw420": {},
}

func IsValidEmail(s string) bool {
	trimmed := strings.TrimSpace(s)
	return len(trimmed) <= 254 && emailRegex.MatchString(trimmed)
}

func NormalizeBDPhone(s string) string {
	clean := strings.ReplaceAll(strings.TrimSpace(s), " ", "")
	clean = strings.ReplaceAll(clean, "-", "")
	return clean
}

func IsValidBDPhone(s string) bool {
	return bdPhoneRegex.MatchString(NormalizeBDPhone(s))
}

func IsValidUUID(s string) bool {
	_, err := uuid.Parse(strings.TrimSpace(s))
	return err == nil
}

func Slugify(s string) string {
	lower := strings.ToLower(strings.TrimSpace(s))
	slug := nonSlugRegex.ReplaceAllString(lower, "-")
	return strings.Trim(slug, "-")
}

// ValidatePassword enforces password hygiene per ISO/IEC 27002:2022 §5.17.
func ValidatePassword(pw string) error {
	if len(pw) < 8 {
		return fmt.Errorf("password must be at least 8 characters")
	}
	if len(pw) > 128 {
		return fmt.Errorf("password must be at most 128 characters")
	}
	if _, weak := commonWeakPasswords[strings.ToLower(pw)]; weak {
		return fmt.Errorf("password is too common; please choose a stronger passphrase")
	}
	var hasLetter, hasDigit bool
	for _, r := range pw {
		if unicode.IsLetter(r) {
			hasLetter = true
		} else if unicode.IsDigit(r) {
			hasDigit = true
		}
	}
	if !hasLetter || !hasDigit {
		return fmt.Errorf("password must include both letters and numbers")
	}
	return nil
}

// IsSafeURL rejects javascript:, data:, vbscript:, and malformed URLs (ISO/IEC 27002:2022 §8.28).
func IsSafeURL(raw string) bool {
	s := strings.TrimSpace(raw)
	if s == "" {
		return true
	}
	if strings.HasPrefix(s, "/") && !strings.HasPrefix(s, "//") {
		return true
	}
	u, err := url.Parse(s)
	if err != nil {
		return false
	}
	scheme := strings.ToLower(u.Scheme)
	return (scheme == "https" || scheme == "http") && u.Host != ""
}

// MaskPhone masks middle digits of a phone number (ISO/IEC 27002:2022 §8.11 Data Masking).
func MaskPhone(phone string) string {
	p := NormalizeBDPhone(phone)
	if len(p) <= 6 {
		return "***"
	}
	return p[:3] + strings.Repeat("*", len(p)-6) + p[len(p)-3:]
}

// MaskEmail masks the local part of an email address (ISO/IEC 27002:2022 §8.11 Data Masking).
func MaskEmail(email string) string {
	e := strings.TrimSpace(email)
	parts := strings.SplitN(e, "@", 2)
	if len(parts) != 2 || parts[0] == "" {
		return ""
	}
	local := parts[0]
	if len(local) <= 2 {
		return local[:1] + "***@" + parts[1]
	}
	return local[:2] + strings.Repeat("*", len(local)-2) + "@" + parts[1]
}

func HasAnyRole(userRoles []string, allowed ...string) bool {
	set := make(map[string]struct{}, len(userRoles))
	for _, r := range userRoles {
		set[strings.ToLower(r)] = struct{}{}
	}
	for _, a := range allowed {
		if _, ok := set[strings.ToLower(a)]; ok {
			return true
		}
	}
	return false
}
