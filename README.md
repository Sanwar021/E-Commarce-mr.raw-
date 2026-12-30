# MR RAW420 — Men's Fashion E-Commerce Platform

Complete, full-stack men's fashion e-commerce platform built for Bangladesh (`BDT / ৳`):

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS
- **Backend:** Go 1.26, Gin, pgx/v5, bcrypt, HttpOnly session cookies + CSRF protection + RBAC
- **Database:** PostgreSQL with versioned SQL migrations, foreign keys, check constraints, and transaction-safe inventory locking (`FOR UPDATE`)

## Repository Structure

```text
.
├── apps/web/               # Next.js storefront & /admin dashboard
├── services/api/           # Go REST API, migrations, seed & create-admin CLIs
│   ├── cmd/api/            # HTTP server entrypoint
│   ├── cmd/seed/           # Idempotent demo data seeder (18 categories, 20 products)
│   ├── cmd/create-admin/   # Safe CLI to create Super Admin from env/flags
│   ├── internal/
│   │   ├── config/
│   │   ├── database/
│   │   ├── handlers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── repositories/
│   │   ├── routes/
│   │   ├── storage/
│   │   └── validators/
│   └── migrations/
├── docs/api/openapi.yaml   # OpenAPI 3.0 specification
├── docker-compose.yml      # Local PostgreSQL 16
└── .env.example
```

## Local Setup (Windows PowerShell)

### 1. Prerequisites
- Go 1.23+ (verified with Go 1.26.2)
- Node.js 20+ (verified with Node 24.14.1)
- PostgreSQL 16 (local installation or Docker Desktop)

### 2. Configure Environment
```powershell
Copy-Item .env.example .env
# Edit .env to set DATABASE_URL, API_PORT (default 8081), CSRF_SECRET, and ADMIN_PASSWORD
```

### 3. Start PostgreSQL (if using Docker)
```powershell
docker compose up -d postgres
```

### 4. Run Migrations & Seed Demo Data
The API automatically runs SQL migrations on startup. To seed 18 categories, 20 demo products, banners, settings, and demo coupons (`RAW10`, `WELCOME200`):
```powershell
Set-Location services/api
go run ./cmd/seed
```

### 5. Create Initial Super Admin (No hardcoded default passwords)
```powershell
Set-Location services/api
go run ./cmd/create-admin -email "admin@mrraw420.example" -password "YourStrongPassword!" -name "MR RAW420 Admin"
```

### 6. Start the Go API Server
```powershell
Set-Location services/api
go run ./cmd/api
# Health: http://localhost:8081/health
# Readiness: http://localhost:8081/ready
```

### 7. Start the Next.js Storefront & Admin Dashboard
```powershell
Set-Location apps/web
npm install
npm run dev
# Storefront: http://localhost:3000
# Admin Panel: http://localhost:3000/admin
```

## Build & Verification Commands
```powershell
# Backend
Set-Location services/api
go vet ./...
go build ./...

# Frontend
Set-Location apps/web
npm run typecheck
npm run build
```

## Security Highlights
- Authoritative server-side pricing, coupon validation, delivery charge calculation, and stock checks inside PostgreSQL transactions (`SELECT ... FOR UPDATE`).
- `stock_quantity >= 0` enforced at the database constraint level with full `inventory_movements` audit trail.
- HttpOnly server-managed sessions (`mr420_session`), CSRF token validation (`X-CSRF-Token`), bcrypt password hashing, login rate limiting, and backend RBAC enforcement for all `/api/v1/admin/*` routes.
- Secure local image upload validation (JPEG/PNG/WEBP magic-byte check, size cap).
- Cash on Delivery is live. bKash and Nagad support manual TrxID submission (`awaiting_verification`) until confirmed by an admin. Online payment gateways (SSLCommerz/bKash API) are NOT simulated; configure credentials in `.env` when integrating.

## Key Storefront Routes
- `/` — Editorial homepage (hero slider, featured collections, new arrivals, categories, best sellers, traditional collection, brand story, service strip, newsletter)
- `/shop`, `/categories/[slug]`, `/new-arrivals`, `/best-sellers`, `/sale`, `/search`
- `/products/[slug]` — Gallery, variants, size guide, stock, verified reviews, related items
- `/cart`, `/checkout`, `/wishlist`, `/track-order`
- `/login`, `/register`, `/forgot-password`, `/account`
- `/about`, `/contact`, `/faq`, `/shipping-policy`, `/return-policy`, `/privacy-policy`, `/terms`

## Admin Routes (`/admin`)
- `/admin` — Live PostgreSQL KPIs, 14-day sales chart, recent orders, low-stock alerts
- `/admin/orders` — Status/payment updates, TrxID verification, printable invoice
- `/admin/products`, `/admin/categories`, `/admin/inventory`
- `/admin/customers`, `/admin/coupons`, `/admin/banners`, `/admin/reviews`, `/admin/settings`
