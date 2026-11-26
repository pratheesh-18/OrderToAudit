# Order-to-Audit Management System (Food Manufacturing ERP)

An enterprise-grade, full-stack **Order-to-Audit & Manufacturing ERP** built for a small-to-medium food manufacturer. It manages the complete commercial and production lifecycle with an immutable stock ledger, BOM-driven production, GST billing, weighted average costing, and executive audit reporting.

---

## 1. Core Features

- **Role-Based Access Control (5 Roles)**: `ADMIN`, `SALESMAN`, `PRODUCTION_SUPERVISOR`, `AUDITOR` (strictly read-only), and `OWNER` secured via JWT + bcrypt.
- **Master Data Management**: Products (SKU, HSN, GST %, Pack Size), Customers (Retailer/Distributor, State Code, GSTIN, Place of Supply), Suppliers, Raw Materials & Packaging, and Versioned BOM Recipes.
- **Purchase & Inventory Ledger**: Opening stock intake, GST-calculated Purchase Orders, atomic inventory postings, stock adjustments with audit reasons, negative-stock prevention, and ledger balance reconciliation (`Opening + Receipts - Issues ± Adjustments`).
- **Production & BOM Engine**: Multi-batch scaling, actual vs planned consumption tracking, damaged packaging & scrap logging, ±3% variance alerts, and automatic raw material deduction + finished goods receipt.
- **Sales Order Management & Offline PWA**: Mobile-first `< 1 minute` Salesman ordering with customer-specific pricing, IndexedDB offline capture + auto-sync, Admin stock verification, approval/rejection workflow, and concurrency-safe dispatch.
- **GST Billing, Dispatch & Payments**: FY-numbered GST Tax Invoices (`CGST+SGST` intra-state vs `IGST` interstate), downloadable `pdfkit` PDFs, Credit Note cancellation, full/partial dispatch, and partial/full payment tracking.
- **Product Costing & Profitability**: Weighted average raw material valuation, Labour/Gas & Power overhead allocation, unit cost (`Total Cost ÷ Actual Good Output`), and product-wise profit margin charts.
- **15 Audit Reports & Owner Dashboard**: Real-time KPIs, 6 Recharts visualizations, multi-criteria filtering, and Excel (`.xlsx`), CSV, and PDF exports.

---

## 2. Technology Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Lucide React, Recharts, Axios, IndexedDB (Offline PWA).
- **Backend**: Node.js, Express.js, TypeScript, Zod validation, `jsonwebtoken`, `bcryptjs`, `pdfkit`, `exceljs`.
- **Database & ORM**: PostgreSQL 18 + Prisma ORM (`v5.22.0`).

---

## 3. Architecture

```text
Food_web/
├── backend/
│   ├── prisma/          # schema.prisma & seed.ts
│   ├── src/
│   │   ├── config/      # environment.ts, db.ts
│   │   ├── controllers/ # HTTP handlers
│   │   ├── middleware/  # authenticate, authorize (RBAC), validateRequest
│   │   ├── routes/      # REST endpoints mounted under /api
│   │   ├── services/    # Transactional business logic & PDF/Excel exports
│   │   ├── validators/  # Zod schemas
│   │   └── tests/       # 29 automated unit, benchmark & security tests
├── frontend/
│   ├── public/          # manifest.webmanifest, sw.js (PWA)
│   └── src/
│       ├── components/  # Reusable UI & layout primitives
│       ├── hooks/       # useAuth, useNetworkStatus
│       ├── layouts/     # MainLayout, Sidebar, Header, AuthLayout
│       ├── pages/       # Dashboards, Master Data, Inventory, Production, Sales, Billing, Costing, Reports
│       ├── services/    # Axios API clients
│       ├── types/       # TypeScript domain models
│       └── utils/       # offlineOrdersDb (IndexedDB), formatters
├── DESIGN_NOTE.md       # Architecture, ER Diagram & Costing/Ledger Design Note
├── DEMO_SCRIPT.md       # < 8-minute Benchmark Walkthrough Script
└── render.yaml          # Production deployment blueprint
```

---

## 4. Installation & Local Setup

### Prerequisites
- Node.js 20+
- PostgreSQL 15+

### Environment Variables

**`backend/.env`** (see `backend/.env.example`):
```env
PORT=5000
NODE_ENV=development
DATABASE_URL="postgresql://postgres:Welcome@123@localhost:5432/order_to_audit_db?schema=public"
JWT_SECRET="your-secure-random-jwt-secret"
JWT_EXPIRES_IN="8h"
CORS_ORIGIN="http://localhost:5173"
```

**`frontend/.env`** (see `frontend/.env.example`):
```env
VITE_API_BASE_URL="http://localhost:5000/api"
```

### Database Setup, Migration & Seed Commands
```powershell
cd backend
npm install
npx prisma generate
npx prisma db push        # Sync schema to PostgreSQL
npx tsx prisma/seed.ts    # Seed users, master data, BOMs, opening stock & benchmark data
```

### Run Development Servers
```powershell
# Terminal 1 - Backend (http://localhost:5000)
cd backend
npm run dev

# Terminal 2 - Frontend (http://localhost:5173)
cd frontend
npm run dev
```

### Health Check
- `GET http://localhost:5000/api/health` returns database connectivity and uptime telemetry.

---

## 5. Test Commands & Results

```powershell
# Run all 29 automated backend unit, benchmark & security tests
cd backend
npm test

# Production TypeScript & Vite Builds
cd backend && npm run build
cd frontend && npm run build
```

**Verified Test Suite**: **29 / 29 tests passing** (`0` failures), including end-to-end benchmark, concurrency safety, GST splits, weighted average costing, 15 report exports, and RBAC/JWT security tests.

---

## 6. Demo Login Credentials

| Role | Email | Password | Default Landing |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@ordertoaudit.com` | `admin123` | `/admin/dashboard` |
| **Salesman** | `sales@ordertoaudit.com` | `sales123` | `/sales/dashboard` |
| **Production Supervisor** | `supervisor@ordertoaudit.com` | `supervisor123` | `/production/dashboard` |
| **Accountant / Auditor** | `auditor@ordertoaudit.com` | `auditor123` | `/auditor/dashboard` |
| **Owner** | `owner@ordertoaudit.com` | `owner123` | `/owner/dashboard` |

---

## 7. Verified Benchmark Results (Murukku 200g)

| Metric | Expected Benchmark | Verified System Result |
| :--- | :--- | :--- |
| **Flour Weighted Avg Rate** | `(100×42 + 60×45) / 160` = ₹43.125/kg | **₹43.125/kg** |
| **Flour Closing Stock** | `100 + 60 - 40` = 120 kg | **120 kg** |
| **Oil Closing Stock** | `30 - 10.5` = 19.5 L | **19.5 L** (+5% Warning) |
| **Pouch Closing Stock** | `500 - (188 + 6)` = 306 pcs | **306 pieces** |
| **Carton Closing Stock** | `30 - 9` = 21 pcs | **21 pieces** |
| **Finished Goods (Post-Prod)** | `50 + 188` = 238 packets | **238 packets** (-6% Yield Warning) |
| **Unit Cost / Packet** | `(3225 + 399 + 1200 + 600) / 188` | **₹28.8511 / packet** |
| **Retailer A GST Invoice (TN)** | `150 × ₹50` + 2.5% CGST + 2.5% SGST | **₹7,875.00** |
| **Retailer A Outstanding** | `₹7,875 - ₹4,000` payment | **₹3,875.00** (`PARTIALLY_PAID`) |
| **Finished Goods (Post-Dispatch)** | `238 - 150` = 88 packets | **88 packets** |
| **Distributor B Order (120 pkts)** | `120 - 88` = 32 packets short | **Blocked: 32 packets shortage** |

---

## 8. Production Deployment

1. **Hosted PostgreSQL**: Provision a PostgreSQL instance (e.g., Render PostgreSQL, Supabase, or Neon) and set `DATABASE_URL`.
2. **Backend Service**: Deploy `backend/` using build command `npm install && npx prisma generate && npm run build` and start command `npx prisma db push && npm start` (see `render.yaml`).
3. **Frontend Static Site**: Deploy `frontend/` using build command `npm install && npm run build`, publishing `frontend/dist` with `VITE_API_BASE_URL` pointing to the deployed backend `/api` URL.

---

## 9. Known Limitations

- Single-currency (`INR ₹`) valuation and Indian GST (`CGST/SGST` vs `IGST`) tax engine.
- Units of measurement are tracked consistently per SKU/material; automatic cross-unit conversion (e.g., grams to kilograms inside a single transaction) is left for future enhancement.
- Offline order capture caches customer & pricing snapshots in IndexedDB from the last online session.
