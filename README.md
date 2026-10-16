# UpVolt CFO & Finance Operations Portal ⚡

A secure, production-minded financial management portal and double-entry accounting engine built for **UpVolt** — a startup supplying electronic components, developer kits, and sensors to college students and engineering institutions across India.

---

## 1. Key Architectural Principles & Features

- **Double-Entry General Ledger Engine**: Enforces $\sum \text{Debits} \equiv \sum \text{Credits}$ on every transaction.
- **Accurate Accounting Distinction**:
  - **Bill Recognition $\neq$ Payment Settlement**: Booking a supplier bill recognizes liability and expense; paying the bill settles the liability and reduces bank cash without double-booking cost.
  - **Inventory Purchases as Assets**: Raw component sourcing enters current inventory (`acc-1200`) and is only converted to COGS upon order delivery.
  - **Profit $\neq$ Cash**: P&L reflects earned revenue and incurred operating expenses; Cash Flow statement tracks liquid receipts and disbursements with direct reconciliation.
  - **Profit Reinvestment Isolation**: Reinvestment allocation is an equity commitment, not a P&L expense deduction.
  - **Internal Transfers**: Cash movement between UpVolt accounts shifts balances with zero revenue or expense impact.
- **Indian Financial Localization**:
  - Currency: Indian Rupee (`₹` / INR) stored in integer **paise** to eliminate floating-point errors.
  - Number formatting: Indian numeral grouping (`en-IN`: `₹1,41,600.00`).
  - Configurable GST/tax rates (default 18%).
  - Indian Fiscal Year Cycle (April 1 to March 31).
- **Existing Portal Integration**:
  - Treats UpVolt's existing warehouse and order delivery portal as the single source of truth for stock facts and delivered orders.
  - Idempotent batch CSV and Excel (.xlsx) importer with duplicate detection and preview validation.
- **Role-Based Access Control (RBAC)**:
  - `CFO_ADMIN`: Full administrative and approval authority.
  - `FOUNDER_MANAGEMENT`: Executive viewing, approvals, and strategy.
  - `FINANCE_STAFF`: Day-to-day bill recording, payment disbursements, and reconciliations.
  - `OPERATIONS_READONLY`: Read-only access to deliveries, orders, and expenses.
  - `AUDITOR`: Read-only access to general ledger, trial balance, and audit logs.
- **Tamper-Evident Audit Trail**:
  - Immutable audit logs capturing every creation, approval, reversal, and sync event with user identity and timestamp.

---

## 2. Technology Stack

- **Backend**: Node.js v22 (LTS), Express, TypeScript, native `node:sqlite` (`DatabaseSync` with STRICT mode, ACID transactions, and foreign keys enabled).
- **Frontend**: React 18, Vite, Tailwind CSS, Lucide Icons, Recharts.
- **Testing**: Vitest integration and unit testing suite.
- **Storage**: Private uploads directory for invoices, receipts, and challans.

---

## 3. Quickstart Setup Guide

### Prerequisites
- Node.js v22 LTS (installed at `%LOCALAPPDATA%\Programs\nodejs` or standard path).
- Git.

### Installation & Initialization
```bash
# 1. Install dependencies
npm install

# 2. Seed initial demo data (Clearly labeled fictional UpVolt startup records)
npm run seed

# 3. Run automated accounting tests
npm test

# 4. Start Development Server (Runs backend on :5000 and frontend on :3000 concurrently)
npm run dev
```

The portal will be accessible at: **`http://localhost:3000`** (or backend API on `http://localhost:5000`).

---

## 4. Production Build & Execution

```bash
# Build both frontend and backend
npm run build

# Start production server (serves API and compiled static UI)
npm start
```

---

## 5. VS Code Integration

The project includes ready-to-use VS Code workspace configurations in `.vscode/`:
- **`tasks.json`**: Pre-configured build (`npm run dev`) and test tasks (`npm test`). Press `Ctrl+Shift+B` to launch.
- **`launch.json`**: Full debugger configuration for backend TypeScript services.
- **`settings.json`**: Formatter and exclusion rules.

---

## 6. Database Backup & Disaster Recovery

The portal uses SQLite with ACID transactions and Write-Ahead Logging (`upvolt_cfo.db`).

### To Create a Backup:
```powershell
# Copy the database file while the system is running or idle
Copy-Item "./data/upvolt_cfo.db" "./data/upvolt_cfo_backup_$(Get-Date -Format 'yyyyMMdd_HHmmss').db"
```

### To Restore from Backup:
```powershell
# Stop the server and replace the database file
Copy-Item "./data/upvolt_cfo_backup_XXXXXX.db" "./data/upvolt_cfo.db"
```

---

## 7. Documentation Links
- [ACCOUNTING_RULES.md](file:///c:/Users/PRINCE/Downloads/CFO%20Portal/ACCOUNTING_RULES.md): Detailed explanations of double-entry rules, bill settlement separation, COGS, and reinvestment tracking.
- [INTEGRATION_GUIDE.md](file:///c:/Users/PRINCE/Downloads/CFO%20Portal/INTEGRATION_GUIDE.md): CSV / Excel import specifications and REST API integration checklist.
- [.env.example](file:///c:/Users/PRINCE/Downloads/CFO%20Portal/.env.example): Environment variable templates and secret placeholders.
