package main

import (
	"context"
	"flag"
	"fmt"
	"log"
	"os"
	"strings"

	"golang.org/x/crypto/bcrypt"
	"mr-raw420/api/internal/config"
	"mr-raw420/api/internal/database"
	"mr-raw420/api/internal/validators"
)

func main() {
	emailFlag := flag.String("email", os.Getenv("ADMIN_EMAIL"), "Admin email address")
	passwordFlag := flag.String("password", os.Getenv("ADMIN_PASSWORD"), "Admin password (min 8 chars)")
	nameFlag := flag.String("name", os.Getenv("ADMIN_NAME"), "Admin display name")
	flag.Parse()

	email := strings.ToLower(strings.TrimSpace(*emailFlag))
	password := *passwordFlag
	name := strings.TrimSpace(*nameFlag)
	if name == "" {
		name = "MR RAW420 Admin"
	}

	if !validators.IsValidEmail(email) {
		log.Fatal("Please provide a valid admin email via -email or ADMIN_EMAIL")
	}
	if len(password) < 8 {
		log.Fatal("Please provide an admin password (min 8 characters) via -password or ADMIN_PASSWORD")
	}

	cfg := config.Load()
	ctx := context.Background()
	pool, err := database.Connect(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("connect db: %v", err)
	}
	defer pool.Close()

	if err := database.RunMigrations(ctx, pool, "./migrations"); err != nil {
		log.Fatalf("run migrations: %v", err)
	}

	_, _ = pool.Exec(ctx, `INSERT INTO roles (name, description) VALUES ('super_admin', 'Full administrative access') ON CONFLICT (name) DO NOTHING`)

	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		log.Fatalf("hash password: %v", err)
	}

	var userID string
	err = pool.QueryRow(ctx, `
		INSERT INTO users (full_name, email, password_hash, is_active, email_verified)
		VALUES ($1, $2, $3, TRUE, TRUE)
		ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name, password_hash = EXCLUDED.password_hash, is_active = TRUE
		RETURNING id
	`, name, email, string(hash)).Scan(&userID)
	if err != nil {
		log.Fatalf("upsert admin: %v", err)
	}

	_, err = pool.Exec(ctx, `
		INSERT INTO user_roles (user_id, role_id)
		SELECT $1, id FROM roles WHERE name = 'super_admin'
		ON CONFLICT DO NOTHING
	`, userID)
	if err != nil {
		log.Fatalf("assign role: %v", err)
	}

	fmt.Printf("Super Admin ready: %s (id=%s)\n", email, userID)
}
