# UpVolt CFO Portal — Critical Accounting Architecture & Ledger Rules

## 1. Executive Summary & Double-Entry Foundation
The UpVolt CFO Portal implements a strict **double-entry general ledger architecture**. Financial statements (Profit & Loss, Balance Sheet, Cash Flow) are **never** calculated by blindly aggregating transaction rows; they are derived from verified, balanced journal entries where:
$$\sum \text{Debits} \equiv \sum \text{Credits}$$

All monetary amounts are stored in **integer paise** (1 Rupee = 100 paise) to eliminate IEEE 754 floating-point rounding errors. Display formatting follows the **Indian Numbering System** (`en-IN`: `₹1,41,600.00`).

---

## 2. Core Separation of Accounting Concepts

### Rule A: Revenue is NOT Cash Collected
- **Revenue Recognition**: Recognized upon delivery of goods to customers (`sales_orders.delivery_status = 'DELIVERED'`), adjusted for discounts and returns.
- **Cash Inflow**: Only recognized when payment is confirmed settled in an UpVolt bank or cash account (`payments.payment_type = 'CUSTOMER_RECEIPT'`).
- **Accounts Receivable (AR)**: Represents delivered orders awaiting customer payment collection.

### Rule B: Bill Recognition vs. Payment Settlement (Zero Double-Counting)
A frequent flaw in naive startup accounting is recording cost both when an invoice arrives and when it is paid. The UpVolt Portal enforces two distinct lifecycle events:

1. **Bill Recognition (Accrual Event)**:
   - Triggered when a supplier invoice or operating expense is approved.
   - **Debit**: Operating Expense Account (e.g. `acc-6010` Travel, `acc-6070` Rent) or Asset Account (`acc-1200` Inventory).
   - **Debit**: GST Input Tax Credit / Tax Expense (`acc-2020`).
   - **Credit**: Accounts Payable (`acc-2010`).
   *Impact: Liability and cost recognized. Cash balance remains untouched.*

2. **Payment Disbursement (Settlement Event)**:
   - Triggered when funds are remitted via UPI, NEFT/RTGS, or Net Banking.
   - **Debit**: Accounts Payable (`acc-2010`).
   - **Credit**: Bank Account Asset (`acc-1020` HDFC Bank, etc.).
   *Impact: Settles AP liability and reduces liquid bank balance. Zero new expense is booked on the P&L.*

### Rule C: Inventory Sourcing vs. Cost of Goods Sold (COGS)
- **Component Purchases**: When bulk electronic components (microcontrollers, sensors, ICs) are purchased from distributors like Mouser or Silicon Distributors, they are booked as **Inventory on Hand (Current Asset: `acc-1200`)**, not immediate operating expenses.
- **COGS Recognition**: Cost of Goods Sold (`acc-5010`) is derived from delivered customer order records imported from the existing inventory/order portal.
- **Gross Profit**:
  $$\text{Gross Profit} = \text{Net Sales Revenue} - \text{COGS}$$

### Rule D: Profit Allocation & Reinvestment Projects (Isolation from Expenses)
- Allocating retained earnings or accounting profit to a reinvestment pool (e.g. `Bulk Microcontroller Sourcing`, `Lab Gear Upgrade`, `Campus Outreach`) is an **equity allocation**, **not** an operating expense.
- It does **not** reduce Net Profit or cash balance upon creation.
- When funds from a reinvestment project are spent, the spend is linked to an existing bill or payment. This tracks project budget utilization while preventing duplicate cost booking.
- Releasing unspent project allocation returns funds to the unallocated reserve without recording artificial income.

### Rule E: Internal Account Transfers
- Transfers between UpVolt-owned accounts (e.g. HDFC Operating to ICICI Tax Reserve, or Cash Box replenishment):
  - **Debit**: Destination Bank Account.
  - **Credit**: Source Bank Account.
  *Impact: Balance shifts between accounts. Zero revenue and zero expense.*

### Rule F: Founder Funding & Loans
- Founder equity infusions, loans, and loan repayments are classified under Equity (`acc-3010`) and Liabilities, never as operational revenue or operating expenses.

---

## 3. Chart of Accounts (COA) Summary

| Code | Account Name | Type | Normal Balance | Description |
|---|---|---|---|---|
| **1010** | Bangalore Lab Petty Cash | ASSET | DEBIT | Physical petty cash lockbox |
| **1020** | HDFC Current Operating A/c | ASSET | DEBIT | Primary operating bank account |
| **1030** | ICICI Tax & Contingency Reserve | ASSET | DEBIT | Reserve for GST, TDS & buffers |
| **1100** | Accounts Receivable (Customers) | ASSET | DEBIT | Delivered customer orders pending settlement |
| **1200** | Inventory on Hand (Components) | ASSET | DEBIT | Electronic components stock asset |
| **2010** | Accounts Payable (Suppliers) | LIABILITY | CREDIT | Unpaid vendor invoices |
| **2020** | GST & Statutory Taxes Payable | LIABILITY | CREDIT | Net GST liability |
| **3010** | Founder / Owner Equity | EQUITY | CREDIT | Paid-up capital and founder infusions |
| **3020** | Retained Earnings | EQUITY | CREDIT | Accumulated reinvested earnings |
| **4010** | Electronic Component Sales | REVENUE | CREDIT | Gross component sales to colleges/students |
| **4020** | Shipping Fees Collected | REVENUE | CREDIT | Fulfillment fees collected |
| **4090** | Customer Returns & Discounts | REVENUE | DEBIT | Contra-revenue refunds and discounts |
| **5010** | Cost of Goods Sold (COGS) | EXPENSE | DEBIT | Component purchase cost for sold units |
| **5020** | Outbound Courier & Freight | EXPENSE | DEBIT | Courier remittances (Delhivery, etc.) |
| **6010-6100** | Operating Expenses | EXPENSE | DEBIT | Travel, Rent, Salaries, Tools, Software |

---

## 4. Reversal and Void Policy
Once a financial record has posted to the general ledger:
1. **Hard deletion is prohibited**: Records are never dropped from the database.
2. **Reversals require mandatory explanation**: An authorized user (CFO or Founder) must provide a reason of at least 5 characters.
3. **Balanced Offsetting Entry**: An automated reversal journal entry is posted with debits and credits inverted, preserving the historical audit trail.
