-- UpVolt CFO Portal: Production Relational Accounting Schema (SQLite with STRICT mode / Foreign Keys)
PRAGMA foreign_keys = ON;

-- 1. Users & Roles
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('CFO_ADMIN', 'FOUNDER_MANAGEMENT', 'FINANCE_STAFF', 'OPERATIONS_READONLY', 'AUDITOR')),
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 2. Chart of Accounts (Double-Entry Backbone)
CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE')),
    sub_type TEXT NOT NULL,
    normal_balance TEXT NOT NULL CHECK(normal_balance IN ('DEBIT', 'CREDIT')),
    description TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_accounts_type ON accounts(type);
CREATE INDEX IF NOT EXISTS idx_accounts_code ON accounts(code);

-- 3. General Journal (Double-Entry Header)
CREATE TABLE IF NOT EXISTS journal_entries (
    id TEXT PRIMARY KEY,
    entry_number TEXT UNIQUE NOT NULL,
    entry_date TEXT NOT NULL,
    description TEXT NOT NULL,
    reference_type TEXT NOT NULL CHECK(reference_type IN ('BILL', 'PAYMENT', 'SALES_ORDER', 'TRANSFER', 'MANUAL', 'REVERSAL')),
    reference_id TEXT,
    is_reversed INTEGER NOT NULL DEFAULT 0,
    reversed_by_entry_id TEXT REFERENCES journal_entries(id),
    reversal_reason TEXT,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_journal_entries_date ON journal_entries(entry_date);
CREATE INDEX IF NOT EXISTS idx_journal_entries_ref ON journal_entries(reference_type, reference_id);

-- 4. Journal Lines (Debits and Credits)
CREATE TABLE IF NOT EXISTS journal_lines (
    id TEXT PRIMARY KEY,
    journal_entry_id TEXT NOT NULL REFERENCES journal_entries(id) ON DELETE CASCADE,
    account_id TEXT NOT NULL REFERENCES accounts(id),
    debit_paise INTEGER NOT NULL DEFAULT 0,
    credit_paise INTEGER NOT NULL DEFAULT 0,
    memo TEXT,
    CHECK (debit_paise >= 0 AND credit_paise >= 0),
    CHECK (debit_paise > 0 OR credit_paise > 0)
);
CREATE INDEX IF NOT EXISTS idx_journal_lines_entry ON journal_lines(journal_entry_id);
CREATE INDEX IF NOT EXISTS idx_journal_lines_account ON journal_lines(account_id);

-- 5. Expense Categories & Subcategories
CREATE TABLE IF NOT EXISTS expense_categories (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    default_account_id TEXT REFERENCES accounts(id),
    is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS expense_subcategories (
    id TEXT PRIMARY KEY,
    category_id TEXT NOT NULL REFERENCES expense_categories(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1
);

-- 6. Bills and Operating Expenses (Recognition of Liability / Cost)
CREATE TABLE IF NOT EXISTS bills_and_expenses (
    id TEXT PRIMARY KEY,
    bill_number TEXT UNIQUE NOT NULL,
    supplier_name TEXT NOT NULL,
    bill_date TEXT NOT NULL,
    due_date TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('UNPAID', 'PARTIALLY_PAID', 'PAID', 'VOIDED', 'REVERSED')) DEFAULT 'UNPAID',
    currency TEXT NOT NULL DEFAULT 'INR',
    subtotal_paise INTEGER NOT NULL DEFAULT 0,
    tax_paise INTEGER NOT NULL DEFAULT 0,
    total_paise INTEGER NOT NULL DEFAULT 0,
    paid_paise INTEGER NOT NULL DEFAULT 0,
    notes TEXT,
    is_recurring INTEGER NOT NULL DEFAULT 0,
    recurring_frequency TEXT CHECK(recurring_frequency IN ('MONTHLY', 'QUARTERLY', 'YEARLY')),
    approval_status TEXT NOT NULL CHECK(approval_status IN ('PENDING', 'APPROVED', 'REJECTED')) DEFAULT 'PENDING',
    approved_by TEXT REFERENCES users(id),
    approved_at TEXT,
    rejection_reason TEXT,
    reversal_reason TEXT,
    is_reversed INTEGER NOT NULL DEFAULT 0,
    reversed_at TEXT,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_bills_supplier ON bills_and_expenses(supplier_name);
CREATE INDEX IF NOT EXISTS idx_bills_date ON bills_and_expenses(bill_date);
CREATE INDEX IF NOT EXISTS idx_bills_status ON bills_and_expenses(status);
CREATE INDEX IF NOT EXISTS idx_bills_approval ON bills_and_expenses(approval_status);

-- 7. Bill Split Lines (Multi-category breakdown for a single bill)
CREATE TABLE IF NOT EXISTS expense_splits (
    id TEXT PRIMARY KEY,
    bill_id TEXT NOT NULL REFERENCES bills_and_expenses(id) ON DELETE CASCADE,
    category_id TEXT NOT NULL REFERENCES expense_categories(id),
    subcategory TEXT,
    account_id TEXT NOT NULL REFERENCES accounts(id),
    description TEXT NOT NULL,
    amount_paise INTEGER NOT NULL DEFAULT 0,
    tax_paise INTEGER NOT NULL DEFAULT 0,
    project_id TEXT
);
CREATE INDEX IF NOT EXISTS idx_splits_bill ON expense_splits(bill_id);
CREATE INDEX IF NOT EXISTS idx_splits_category ON expense_splits(category_id);

-- 8. Bank and Cash Accounts
CREATE TABLE IF NOT EXISTS bank_accounts (
    id TEXT PRIMARY KEY,
    account_name TEXT NOT NULL,
    account_number_masked TEXT NOT NULL,
    bank_name TEXT NOT NULL,
    account_type TEXT NOT NULL CHECK(account_type IN ('CHECKING', 'SAVINGS', 'CASH', 'ESCROW')),
    currency TEXT NOT NULL DEFAULT 'INR',
    opening_balance_paise INTEGER NOT NULL DEFAULT 0,
    current_balance_paise INTEGER NOT NULL DEFAULT 0,
    gl_account_id TEXT NOT NULL REFERENCES accounts(id),
    is_active INTEGER NOT NULL DEFAULT 1
);

-- 9. Payments and Cash Settlements (Payment recognition != Expense recognition)
CREATE TABLE IF NOT EXISTS payments (
    id TEXT PRIMARY KEY,
    payment_number TEXT UNIQUE NOT NULL,
    payment_date TEXT NOT NULL,
    payment_type TEXT NOT NULL CHECK(payment_type IN ('SUPPLIER_PAYMENT', 'CUSTOMER_RECEIPT', 'INTERNAL_TRANSFER', 'OWNER_CONTRIBUTION', 'LOAN_REPAYMENT', 'TAX_PAYMENT', 'REFUND')),
    amount_paise INTEGER NOT NULL,
    payment_method TEXT NOT NULL CHECK(payment_method IN ('UPI', 'NEFT_RTGS', 'NET_BANKING', 'DEBIT_CREDIT_CARD', 'CASH', 'CHEQUE')),
    bank_account_id TEXT NOT NULL REFERENCES bank_accounts(id),
    reference_number TEXT,
    notes TEXT,
    status TEXT NOT NULL CHECK(status IN ('COMPLETED', 'VOIDED')) DEFAULT 'COMPLETED',
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_payments_date ON payments(payment_date);
CREATE INDEX IF NOT EXISTS idx_payments_type ON payments(payment_type);

-- 10. Payment Allocations (Linking a cash payment to one or more bills/invoices)
CREATE TABLE IF NOT EXISTS payment_allocations (
    id TEXT PRIMARY KEY,
    payment_id TEXT NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
    bill_id TEXT REFERENCES bills_and_expenses(id),
    allocated_amount_paise INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_allocations_payment ON payment_allocations(payment_id);
CREATE INDEX IF NOT EXISTS idx_allocations_bill ON payment_allocations(bill_id);

-- 11. Internal Account Transfers (Shifts cash without fake revenue or expense)
CREATE TABLE IF NOT EXISTS internal_transfers (
    id TEXT PRIMARY KEY,
    transfer_number TEXT UNIQUE NOT NULL,
    transfer_date TEXT NOT NULL,
    from_account_id TEXT NOT NULL REFERENCES bank_accounts(id),
    to_account_id TEXT NOT NULL REFERENCES bank_accounts(id),
    amount_paise INTEGER NOT NULL,
    reference_number TEXT,
    notes TEXT,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 12. Sales Orders Imported from External Portal (Truth on delivered facts & inventory cogs)
CREATE TABLE IF NOT EXISTS sales_orders (
    id TEXT PRIMARY KEY,
    external_order_id TEXT UNIQUE NOT NULL, -- Idempotency key
    order_date TEXT NOT NULL,
    customer_name TEXT NOT NULL,
    customer_email TEXT,
    delivery_status TEXT NOT NULL CHECK(delivery_status IN ('DELIVERED', 'RETURNED', 'CANCELLED')),
    payment_status TEXT NOT NULL CHECK(payment_status IN ('PAID', 'UNPAID', 'PARTIAL')),
    gross_sales_paise INTEGER NOT NULL DEFAULT 0,
    discount_paise INTEGER NOT NULL DEFAULT 0,
    tax_paise INTEGER NOT NULL DEFAULT 0,
    net_sales_paise INTEGER NOT NULL DEFAULT 0,
    cogs_paise INTEGER NOT NULL DEFAULT 0,
    cost_source TEXT NOT NULL CHECK(cost_source IN ('IMPORTED_PORTAL', 'STANDARD_COST', 'PENDING_REVIEW')),
    import_batch_id TEXT,
    source_system TEXT NOT NULL DEFAULT 'UPVOLT_DELIVERY_PORTAL',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_sales_orders_date ON sales_orders(order_date);
CREATE INDEX IF NOT EXISTS idx_sales_orders_status ON sales_orders(delivery_status);

-- 13. Import Batches (Audit trail of external imports)
CREATE TABLE IF NOT EXISTS import_batches (
    id TEXT PRIMARY KEY,
    source_name TEXT NOT NULL,
    file_name TEXT NOT NULL,
    imported_at TEXT NOT NULL DEFAULT (datetime('now')),
    total_records INTEGER NOT NULL DEFAULT 0,
    successful_records INTEGER NOT NULL DEFAULT 0,
    skipped_records INTEGER NOT NULL DEFAULT 0,
    error_summary TEXT,
    created_by TEXT NOT NULL
);

-- 14. Profit Allocation Plans
CREATE TABLE IF NOT EXISTS profit_allocations (
    id TEXT PRIMARY KEY,
    period_name TEXT NOT NULL,
    total_profit_reference_paise INTEGER NOT NULL,
    allocated_paise INTEGER NOT NULL DEFAULT 0,
    unallocated_paise INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL CHECK(status IN ('DRAFT', 'APPROVED', 'ACTIVE')) DEFAULT 'DRAFT',
    approved_by TEXT REFERENCES users(id),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 15. Reinvestment Projects (Allocations tracked vs actual spend, isolated from double-counting)
CREATE TABLE IF NOT EXISTS reinvestment_projects (
    id TEXT PRIMARY KEY,
    allocation_id TEXT REFERENCES profit_allocations(id),
    name TEXT NOT NULL,
    category TEXT NOT NULL CHECK(category IN ('NEW_INVENTORY_FUNDING', 'MARKETING_SCALE', 'WEBSITE_TECH', 'TOOLS_LAB_EQUIPMENT', 'HIRING_STIPENDS', 'EDUCATION_CAMPUS_PARTNERSHIPS', 'CONTINGENCY_RESERVE')),
    planned_paise INTEGER NOT NULL,
    approved_paise INTEGER NOT NULL DEFAULT 0,
    spent_paise INTEGER NOT NULL DEFAULT 0,
    remaining_paise INTEGER NOT NULL DEFAULT 0,
    funding_source TEXT NOT NULL DEFAULT 'RETAINED_EARNINGS',
    target_date TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('PLANNED', 'APPROVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')) DEFAULT 'PLANNED',
    owner TEXT NOT NULL,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 16. Reinvestment Spending Links (Attaches actual bill/expense to reinvestment without double-expensing)
CREATE TABLE IF NOT EXISTS reinvestment_spending_links (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES reinvestment_projects(id) ON DELETE CASCADE,
    bill_id TEXT REFERENCES bills_and_expenses(id),
    payment_id TEXT REFERENCES payments(id),
    linked_amount_paise INTEGER NOT NULL,
    memo TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 17. Budgets and Limits
CREATE TABLE IF NOT EXISTS budgets (
    id TEXT PRIMARY KEY,
    period_month TEXT NOT NULL, -- Format: YYYY-MM
    category_id TEXT NOT NULL REFERENCES expense_categories(id),
    budget_paise INTEGER NOT NULL,
    alert_threshold_percentage INTEGER NOT NULL DEFAULT 85,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(period_month, category_id)
);

-- 18. Attachments (Receipts, Invoices, Delivery Challans)
CREATE TABLE IF NOT EXISTS attachments (
    id TEXT PRIMARY KEY,
    entity_type TEXT NOT NULL CHECK(entity_type IN ('BILL', 'PAYMENT', 'IMPORT_BATCH')),
    entity_id TEXT NOT NULL,
    file_name TEXT NOT NULL,
    original_name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    file_size_bytes INTEGER NOT NULL,
    file_path TEXT NOT NULL,
    uploaded_by TEXT NOT NULL,
    uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_attachments_entity ON attachments(entity_type, entity_id);

-- 19. Tamper-Resistant Audit Log
CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    timestamp TEXT NOT NULL DEFAULT (datetime('now')),
    user_id TEXT NOT NULL,
    user_name TEXT NOT NULL,
    user_role TEXT NOT NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    ip_address TEXT,
    details_json TEXT
);
CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON audit_logs(timestamp);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs(entity_type, entity_id);

-- 20. Company Settings
CREATE TABLE IF NOT EXISTS company_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
