# BSS Restaurant Management System (RMS)

A full-stack, production-ready Restaurant Management System built on React 19, Vite, Tailwind CSS v4, Node.js/Express, and MongoDB Atlas (Mongoose), tailored for restaurant operations in Bangladesh (`BDT / ৳`, `Asia/Dhaka`, bKash/Nagad/Rocket/Card/Cash, NID/phone validation, configurable VAT & payroll policies).

## Architecture Overview

```text
bss-restaurant/
├── .env.example                 # Required environment variables (no hardcoded credentials)
├── server/
│   ├── app.js                   # Express app (Helmet, CORS, rate limiting, REST routes)
│   ├── server.js                # Entry point, MongoDB Atlas connection, recurring scheduler
│   ├── config/
│   │   ├── env.js               # Environment & Asia/Dhaka configuration
│   │   └── db.js                # Mongoose connection & replica-set transaction wrapper
│   ├── constants/               # RBAC permission matrix, defaults, categories
│   ├── middleware/              # JWT auth, permission authorization, Zod validation, Multer uploads, error handler
│   ├── models/                  # Mongoose schemas with ObjectId refs, validation, indexes & timestamps
│   ├── services/                # Atomic business logic (POS, inventory deduction, recipes, payroll, P&L, reports)
│   ├── routes/                  # Feature-modular Express routers
│   ├── utils/                   # Asia/Dhaka date presets, unit conversion, pagination, sequence IDs
│   └── scripts/
│       ├── seed.js              # Idempotent initial setup & demo dataset
│       └── migrate.js           # Safe schema backfill preserving existing records
├── src/
│   ├── api/client.js            # Authenticated fetch & file upload/export client
│   ├── context/AuthContext.jsx  # Session state, settings & permission checks
│   ├── components/              # Reusable UI primitives, printable receipts/payslips/invoices, themes
│   ├── layouts/                 # Hover-expandable RBAC-aware sidebar & notifications header
│   ├── pages/                   # 19 functional RMS modules (POS, KDS, Inventory, Recipes, Payroll, Finance, Reports, etc.)
│   └── utils/formatters.js      # BDT formatting, Asia/Dhaka date formatting, print helper
└── tests/
    └── rms-workflows.test.js    # End-to-end workflow, RBAC, concurrency & accounting tests
```

## Core Modules

- **Real-Time Dashboard:** Today's & monthly sales, expenses, gross & net profit, workforce status, inventory valuation, low-stock alerts, pending orders & POs, revenue/expense charts, and date presets (`Today`, `Yesterday`, `This Week`, `This Month`, `Previous Month`, `This Year`, `Custom Range`).
- **Point of Sale (POS) & Orders:** Dine-in, Takeaway, and Delivery orders; item variants, add-ons, modifiers, special instructions; configurable VAT/service charge; discounts; split & partial payments (Cash, Card, bKash, Nagad, Rocket, Bank); idempotency protection; printable receipts; authorized refunds & cancellations.
- **Tables & Reservations:** Table seating, server assignment, live Occupied/Available/Reserved state, table order history, order transfer between tables, and customer reservations.
- **Menu & Recipe Costing:** Categories, variants, add-ons, special offers, availability toggles, recipe ingredient mapping with automatic unit conversion (`kg↔gram`, `litre↔ml`, `dozen↔pieces`), live food cost %, and auto-recalculation when purchase prices change.
- **Inventory & Purchasing:** Ingredient tracking, storage locations, expiry dates, automatic atomic recipe deduction upon order completion, negative stock guard (override requires permission), stock-in/out/wastage/physical count movements, requisitions, purchase orders, approvals, duplicate-safe stock receiving, invoices, purchase returns, and supplier ledgers/payments.
- **Employees, Attendance & Payroll:** Expanded employee profiles (BD phone & NID, departments, custom designations, salary structures, bank/MFS details), clock-in/clock-out, overtime & late tracking, shift scheduling, leave approvals, monthly/daily/hourly payroll generation, salary advances/loans, partial/full salary payouts (auto-recorded as expenses; unpaid salaries tracked separately as liabilities), and printable payslips.
- **Expenses & Financial Accounting:** 16 expense categories, receipt uploads, approval/payment workflows, recurring scheduled bills without duplicate payments, Profit & Loss (`Total Revenue - Discounts - Refunds = Net Sales; - COGS = Gross Profit; - Operating Expenses = Operating Profit`), Cash Flow reconciliation, and Accounts Payable/Receivable tracking.
- **Kitchen Display System (KDS):** Simplified kitchen queue with prep timers, delayed order alerts, and zero exposure to financial data.
- **Customers, Notifications, Audit Logs & Reports:** Customer profiles & loyalty points, operational alert notifications, immutable audit logs with previous/new values, and 19 financial/operational reports with Excel (`.xlsx`) and PDF (`.pdf`) export.

## Getting Started

### Prerequisites

- Node.js 20+ and npm
- A MongoDB Atlas cluster (or MongoDB replica set connection string)

### 1. Configure Environment Variables

Inside `bss-restaurant/`, copy `.env.example` to `.env` and set your MongoDB Atlas URI and JWT secret:

```bash
cd bss-restaurant
cp .env.example .env
```

Edit `.env`:
```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/bss_restaurant?retryWrites=true&w=majority
JWT_SECRET=your-strong-random-secret
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Seed or Migrate the Database

```bash
npm run seed      # Idempotently seeds roles, settings, and demo restaurant data
npm run migrate   # Safely backfills new fields while preserving existing MongoDB documents
```

### 4. Run the Application (Frontend + Backend)

```bash
npm run dev
```

- Frontend (Vite): `http://localhost:5173`
- Backend API (Express): `http://localhost:5000` (proxied automatically via `/api` and `/uploads`)

### Demo RBAC Accounts

| Role | Email | Password |
| --- | --- | --- |
| Super Admin / Owner | `superadmin@mail.com` | `super1234` |
| Restaurant Manager | `admin@mail.com` | `admin1234` |
| Accountant | `accountant@mail.com` | `acc1234` |
| Cashier | `cashier@mail.com` | `cash1234` |
| Kitchen Staff | `kitchen@mail.com` | `chef1234` |
| Inventory Manager | `inventory@mail.com` | `inv1234` |
| HR Manager | `hr@mail.com` | `hr1234` |

## Testing & Verification

```bash
npm run lint     # ESLint across frontend, backend, and tests
npm run build    # Production Vite bundle check
npm test         # End-to-end Vitest workflow, RBAC, accounting, and concurrency suite
```

## MongoDB Atlas Backup & Restore Procedures

1. **Automated Cloud Backups (Recommended):** Enable MongoDB Atlas Continuous Cloud Backup or Daily Snapshots in the Atlas console (`Cluster -> Backup`).
2. **Manual Logical Backup (`mongodump`):**
   ```bash
   mongodump --uri="$MONGODB_URI" --archive=bss-backup-$(date +%F).gz --gzip
   ```
3. **Manual Restore (`mongorestore`):**
   ```bash
   mongorestore --uri="$MONGODB_URI" --archive=bss-backup-YYYY-MM-DD.gz --gzip --drop
   ```
4. **Uploaded Files:** Back up the `bss-restaurant/uploads/` directory alongside database snapshots.
