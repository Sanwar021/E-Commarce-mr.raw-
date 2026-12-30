package config

import (
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/joho/godotenv"
)

type Config struct {
	AppEnv         string
	Port           string
	Host           string
	DatabaseURL    string
	AllowedOrigins []string
	CookieSecure   bool
	CookieDomain   string
	SessionTTL     time.Duration
	CSRFSecret     string
	UploadDir      string
	MaxUploadBytes int64
	PublicAPIURL   string
	StorageDriver  string
}

func Load() *Config {
	_ = godotenv.Load("../../.env")
	_ = godotenv.Load(".env")

	ttlHours := getEnvInt("SESSION_TTL_HOURS", 168)
	maxUploadMB := getEnvInt("MAX_UPLOAD_MB", 5)

	originsRaw := getEnv("ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
	origins := make([]string, 0)
	for _, o := range strings.Split(originsRaw, ",") {
		if trimmed := strings.TrimSpace(o); trimmed != "" {
			origins = append(origins, trimmed)
		}
	}

	return &Config{
		AppEnv:         getEnv("APP_ENV", "development"),
		Port:           getEnv("API_PORT", getEnv("PORT", "8081")),
		Host:           getEnv("API_HOST", "0.0.0.0"),
		DatabaseURL:    getEnv("DATABASE_URL", "postgres://postgres:postgres@localhost:5432/mr_raw420?sslmode=disable"),
		AllowedOrigins: origins,
		CookieSecure:   getEnvBool("COOKIE_SECURE", false),
		CookieDomain:   getEnv("COOKIE_DOMAIN", ""),
		SessionTTL:     time.Duration(ttlHours) * time.Hour,
		CSRFSecret:     getEnv("CSRF_SECRET", "dev-csrf-secret-change-in-production"),
		UploadDir:      getEnv("UPLOAD_DIR", "./uploads"),
		MaxUploadBytes: int64(maxUploadMB) * 1024 * 1024,
		PublicAPIURL:   strings.TrimRight(getEnv("PUBLIC_API_URL", "http://localhost:8081"), "/"),
		StorageDriver:  getEnv("STORAGE_DRIVER", "local"),
	}
}

func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func getEnvInt(key string, fallback int) int {
	if v := os.Getenv(key); v != "" {
		if n, err := strconv.Atoi(v); err == nil {
			return n
		}
	}
	return fallback
}

func getEnvBool(key string, fallback bool) bool {
	if v := os.Getenv(key); v != "" {
		if b, err := strconv.ParseBool(v); err == nil {
			return b
		}
	}
	return fallback
}
