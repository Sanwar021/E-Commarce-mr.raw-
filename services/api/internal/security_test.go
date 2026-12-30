package validators_test

import (
	"testing"
	"time"

	"mr-raw420/api/internal/middleware"
	"mr-raw420/api/internal/validators"
)

func TestValidatePassword(t *testing.T) {
	cases := []struct {
		pw      string
		wantErr bool
	}{
		{"short1", true},
		{"password123", true}, // common weak password
		{"alllettersonly", true},
		{"1234567890", true},
		{"StrongPass9", false},
		{"MR420Secure!2026", false},
	}
	for _, tc := range cases {
		err := validators.ValidatePassword(tc.pw)
		if (err != nil) != tc.wantErr {
			t.Errorf("ValidatePassword(%q) err=%v, wantErr=%v", tc.pw, err, tc.wantErr)
		}
	}
}

func TestIsSafeURL(t *testing.T) {
	if !validators.IsSafeURL("/categories/panjabi") {
		t.Fatal("expected relative path to be safe")
	}
	if !validators.IsSafeURL("https://images.unsplash.com/photo-123") {
		t.Fatal("expected https URL to be safe")
	}
	for _, bad := range []string{"javascript:alert(1)", "data:text/html,<script>", "//evil.example/x"} {
		if validators.IsSafeURL(bad) {
			t.Errorf("expected %q to be rejected", bad)
		}
	}
}

func TestDataMasking(t *testing.T) {
	maskedPhone := validators.MaskPhone("01712345678")
	if maskedPhone == "01712345678" || maskedPhone[:3] != "017" || maskedPhone[len(maskedPhone)-3:] != "678" {
		t.Errorf("unexpected masked phone: %q", maskedPhone)
	}
	maskedEmail := validators.MaskEmail("rahim@example.com")
	if maskedEmail == "rahim@example.com" || maskedEmail[:2] != "ra" {
		t.Errorf("unexpected masked email: %q", maskedEmail)
	}
}

func TestBDPhoneAndEmail(t *testing.T) {
	if !validators.IsValidBDPhone("01712345678") || !validators.IsValidBDPhone("+8801912345678") {
		t.Fatal("expected valid BD phones")
	}
	if validators.IsValidBDPhone("12345") || validators.IsValidBDPhone("01212345678") {
		t.Fatal("expected invalid BD phones to fail")
	}
	if !validators.IsValidEmail("buyer@mrraw420.com") || validators.IsValidEmail("not-an-email") {
		t.Fatal("email validation mismatch")
	}
}

func TestRBAC(t *testing.T) {
	if !validators.HasAnyRole([]string{"order_manager"}, "super_admin", "order_manager") {
		t.Fatal("expected order_manager to pass")
	}
	if validators.HasAnyRole([]string{"customer"}, "super_admin", "admin") {
		t.Fatal("customer must not match admin roles")
	}
}

func TestRateLimiterAndLockout(t *testing.T) {
	rl := middleware.NewRateLimiter(2, time.Minute)
	if !rl.Allow("ip:/login") || !rl.Allow("ip:/login") {
		t.Fatal("first 2 requests should pass")
	}
	if rl.Allow("ip:/login") {
		t.Fatal("3rd request should be rate-limited")
	}

	lock := middleware.NewLoginLockout(3, 5*time.Minute)
	if locked, _ := lock.IsLocked("u1"); locked {
		t.Fatal("should not start locked")
	}
	lock.RecordFailure("u1")
	lock.RecordFailure("u1")
	if !lock.RecordFailure("u1") {
		t.Fatal("3rd failure should lock account")
	}
	if locked, _ := lock.IsLocked("u1"); !locked {
		t.Fatal("account should be locked")
	}
	lock.Reset("u1")
	if locked, _ := lock.IsLocked("u1"); locked {
		t.Fatal("reset should clear lockout")
	}
}
