import { db, runInTransaction } from './index';

export function seedDemoData(): void {
  console.log('--- Seeding UpVolt CFO Portal Demo Data (Clearly Labeled Fictional / Demo Records) ---');

  runInTransaction(() => {
    // 1. Company Settings
    const settings = [
      ['company_name', 'UpVolt Technologies Pvt Ltd [DEMO]'],
      ['currency', 'INR'],
      ['timezone', 'Asia/Kolkata'],
      ['default_gst_rate', '18.0'],
      ['fiscal_year_start_month', '4'],
      ['accounting_basis', 'ACCRUAL'],
      ['inventory_valuation_method', 'FIFO']
    ];

    const insertSetting = db.prepare('INSERT OR REPLACE INTO company_settings (key, value) VALUES (?, ?)');
    for (const [key, value] of settings) {
      insertSetting.run(key, value);
    }

    // 2. Users (5 Distinct Roles)
    const users = [
      ['usr-cfo-1', 'Aarav Sharma (CFO)', 'cfo@upvolt.in', 'demo_hash_cfo', 'CFO_ADMIN'],
      ['usr-fnd-1', 'Priya Patel (Co-Founder)', 'founder@upvolt.in', 'demo_hash_founder', 'FOUNDER_MANAGEMENT'],
      ['usr-fin-1', 'Rohan Mehta (Finance Exec)', 'finance@upvolt.in', 'demo_hash_finance', 'FINANCE_STAFF'],
      ['usr-ops-1', 'Vikram Singh (Ops Lead)', 'ops@upvolt.in', 'demo_hash_ops', 'OPERATIONS_READONLY'],
      ['usr-aud-1', 'Kavita Nair (Statutory Auditor)', 'auditor@upvolt.in', 'demo_hash_auditor', 'AUDITOR']
    ];

    const insertUser = db.prepare('INSERT OR REPLACE INTO users (id, name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)');
    for (const u of users) {
      insertUser.run(u[0], u[1], u[2], u[3], u[4]);
    }

    // 3. Chart of Accounts (Standard Indian Startup Double-Entry Setup)
    const accounts = [
      ['acc-1010', '1010', 'Petty Cash', 'ASSET', 'CASH', 'DEBIT', 'Cash in physical petty cash lockbox'],
      ['acc-1020', '1020', 'HDFC Current Operating A/c', 'ASSET', 'BANK', 'DEBIT', 'Primary operating account for bills and collections'],
      ['acc-1030', '1030', 'ICICI Tax & Reserve A/c', 'ASSET', 'BANK', 'DEBIT', 'Reserve account for GST, TDS and emergency buffer'],
      ['acc-1100', '1100', 'Accounts Receivable (Customers)', 'ASSET', 'RECEIVABLE', 'DEBIT', 'Delivered orders awaiting payment settlement'],
      ['acc-1200', '1200', 'Inventory on Hand (Electronic Parts)', 'ASSET', 'INVENTORY', 'DEBIT', 'Unsold microcontrollers, sensors, ICs, passives'],
      ['acc-2010', '2010', 'Accounts Payable (Suppliers)', 'LIABILITY', 'PAYABLE', 'CREDIT', 'Unpaid vendor invoices for components & services'],
      ['acc-2020', '2020', 'GST & Statutory Taxes Payable', 'LIABILITY', 'TAX', 'CREDIT', 'Net GST payable to Government of India'],
      ['acc-3010', '3010', 'Founder / Owner Equity', 'EQUITY', 'CAPITAL', 'CREDIT', 'Initial paid-up equity and founder funding'],
      ['acc-3020', '3020', 'Retained Earnings', 'EQUITY', 'RESERVES', 'CREDIT', 'Accumulated operational earnings reinvested in business'],
      ['acc-4010', '4010', 'Electronic Component Sales Revenue', 'REVENUE', 'OPERATING_SALES', 'CREDIT', 'Gross product sales to college students & labs'],
      ['acc-4020', '4020', 'Shipping & Delivery Fees Collected', 'REVENUE', 'OPERATING_FEES', 'CREDIT', 'Delivery charges collected from customers'],
      ['acc-4090', '4090', 'Customer Returns & Discounts', 'REVENUE', 'CONTRA_REVENUE', 'DEBIT', 'Returns, defect refunds, and promotional coupons'],
      ['acc-5010', '5010', 'Cost of Goods Sold (Component Cost)', 'EXPENSE', 'COGS', 'DEBIT', 'Purchase cost of components physically sold/delivered'],
      ['acc-5020', '5020', 'Outbound Courier & Delivery Freight', 'EXPENSE', 'FULFILLMENT', 'DEBIT', 'Courier partner costs (Delhivery, Blue Dart, India Post)'],
      ['acc-6010', '6010', 'Travel & College Techfest Visits', 'EXPENSE', 'OPERATING', 'DEBIT', 'Travel, train, auto, food for engineering college outreach'],
      ['acc-6020', '6020', 'Packaging & Anti-Static Bags', 'EXPENSE', 'OPERATING', 'DEBIT', 'ESD bubble wrap, corrugated boxes, label printers'],
      ['acc-6030', '6030', 'Salaries & Intern Stipends', 'EXPENSE', 'OPERATING', 'DEBIT', 'Full-time core payroll and college intern stipends'],
      ['acc-6040', '6040', 'Contractor & Technical Services', 'EXPENSE', 'OPERATING', 'DEBIT', 'PCB layout engineers, embedded firmware contractors'],
      ['acc-6050', '6050', 'Marketing & Student Community', 'EXPENSE', 'OPERATING', 'DEBIT', 'Instagram ads, campus workshop sponsorship, posters'],
      ['acc-6060', '6060', 'Software Subscriptions & Tools', 'EXPENSE', 'OPERATING', 'DEBIT', 'GitHub, AWS, accounting tools, EDA licenses'],
      ['acc-6070', '6070', 'Warehouse & Lab Rent', 'EXPENSE', 'OPERATING', 'DEBIT', 'Component packing and assembly space rent'],
      ['acc-6080', '6080', 'Payment Gateway & Bank Charges', 'EXPENSE', 'OPERATING', 'DEBIT', 'Razorpay/Cashfree fees, IMPS charges'],
      ['acc-6090', '6090', 'Lab Tools & Testing Equipment', 'EXPENSE', 'OPERATING', 'DEBIT', 'Digital multimeters, soldering stations, logic analyzers'],
      ['acc-6100', '6100', 'Office & Miscellaneous Expenses', 'EXPENSE', 'OPERATING', 'DEBIT', 'Stationery, refreshments, courier return RTO fees']
    ];

    const insertAccount = db.prepare('INSERT OR REPLACE INTO accounts (id, code, name, type, sub_type, normal_balance, description) VALUES (?, ?, ?, ?, ?, ?, ?)');
    for (const a of accounts) {
      insertAccount.run(a[0], a[1], a[2], a[3], a[4], a[5], a[6]);
    }

    // 4. Bank and Cash Accounts
    const bankAccounts = [
      ['bnk-hdfc-1', 'HDFC Bank Primary Current A/c', 'XXXX-XXXX-4092', 'HDFC Bank', 'CHECKING', 'INR', 35000000, 48250000, 'acc-1020'], // ₹4,82,500.00
      ['bnk-icici-1', 'ICICI Tax & Contingency Reserve', 'XXXX-XXXX-8819', 'ICICI Bank', 'SAVINGS', 'INR', 15000000, 19500000, 'acc-1030'], // ₹1,95,000.00
      ['bnk-cash-1', 'Bangalore Lab Petty Cash', 'CASH-BOX-01', 'Cash Reserve', 'CASH', 'INR', 1500000, 1245000, 'acc-1010'] // ₹12,450.00
    ];

    const insertBank = db.prepare('INSERT OR REPLACE INTO bank_accounts (id, account_name, account_number_masked, bank_name, account_type, currency, opening_balance_paise, current_balance_paise, gl_account_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
    for (const b of bankAccounts) {
      insertBank.run(b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7], b[8]);
    }

    // 5. Expense Categories & Subcategories
    const categories = [
      ['cat-comp', 'COMPONENTS', 'Component Sourcing & Procurement', 'Raw components purchased from manufacturers/distributors', 'acc-1200'],
      ['cat-ship', 'SHIPPING', 'Logistics & Outbound Courier', 'Delivery charges and courier partner remittances', 'acc-5020'],
      ['cat-pack', 'PACKAGING', 'Packaging & Anti-Static Supplies', 'Boxes, bubble rolls, tape, ESD sleeves', 'acc-6020'],
      ['cat-sal', 'SALARIES', 'Salaries & Intern Stipends', 'Payroll and developer/student intern stipends', 'acc-6030'],
      ['cat-mkt', 'MARKETING', 'Student Outreach & Advertising', 'College posters, workshop kits, meta/google ads', 'acc-6050'],
      ['cat-soft', 'SOFTWARE', 'Software & Cloud Infrastructure', 'Hosting, database, SaaS tools', 'acc-6060'],
      ['cat-rent', 'RENT', 'Lab & Office Rent', 'Monthly facility rental and utilities', 'acc-6070'],
      ['cat-trav', 'TRAVEL', 'College Techfest Visits & Field Travel', 'Train, bus, fuel, accommodation during college events', 'acc-6010'],
      ['cat-tools', 'EQUIPMENT', 'Lab Tools & Testing Equipment', 'Multimeters, oscilloscopes, test benches', 'acc-6090'],
      ['cat-gen', 'GENERAL', 'General & Administrative', 'Bank fees, refreshments, misc items', 'acc-6100']
    ];

    const insertCat = db.prepare('INSERT OR REPLACE INTO expense_categories (id, code, name, description, default_account_id) VALUES (?, ?, ?, ?, ?)');
    for (const c of categories) {
      insertCat.run(c[0], c[1], c[2], c[3], c[4]);
    }

    // Subcategories
    const subcategories = [
      ['sub-1', 'cat-comp', 'Microcontrollers (ESP32, STM32, RP2040)'],
      ['sub-2', 'cat-comp', 'Sensors (IMU, Temperature, Gas, Ultrasonic)'],
      ['sub-3', 'cat-comp', 'Passive Components (Resistors, Capacitors)'],
      ['sub-4', 'cat-ship', 'Delhivery Express Surface'],
      ['sub-5', 'cat-ship', 'India Post Speed Post'],
      ['sub-6', 'cat-trav', 'Karnataka College Tech Tour'],
      ['sub-7', 'cat-trav', 'Tamil Nadu Maker Faire'],
      ['sub-8', 'cat-tools', 'Soldering Stations & Tips'],
      ['sub-9', 'cat-tools', 'USB Logic Analyzers']
    ];

    const insertSub = db.prepare('INSERT OR REPLACE INTO expense_subcategories (id, category_id, name) VALUES (?, ?, ?)');
    for (const s of subcategories) {
      insertSub.run(s[0], s[1], s[2]);
    }

    // 6. Demo Bills & Expenses (With proper statuses: Paid, Partially Paid, Unpaid)
    const bills = [
      {
        id: 'bill-demo-01',
        billNumber: 'BILL-2026-001',
        supplierName: 'Silicon Distributors India Ltd [DEMO]',
        billDate: '2026-10-01',
        dueDate: '2026-10-15',
        status: 'PAID',
        subtotalPaise: 12000000, // ₹1,20,000.00
        taxPaise: 2160000,       // ₹21,600.00 (18% GST)
        totalPaise: 14160000,     // ₹1,41,600.00
        paidPaise: 14160000,
        notes: 'Bulk import of 500x ESP32-WROOM-32E and 200x Raspberry Pi Pico W',
        approvalStatus: 'APPROVED',
        approvedBy: 'usr-cfo-1',
        approvedAt: '2026-10-02 10:30:00',
        createdBy: 'usr-fin-1',
        splits: [
          { id: 'split-01-a', categoryId: 'cat-comp', subcategory: 'Microcontrollers (ESP32, STM32, RP2040)', accountId: 'acc-1200', desc: 'ESP32 & RP2040 Inventory', amountPaise: 12000000, taxPaise: 2160000 }
        ]
      },
      {
        id: 'bill-demo-02',
        billNumber: 'BILL-2026-002',
        supplierName: 'RapidKart Logistics & Courier [DEMO]',
        billDate: '2026-10-05',
        dueDate: '2026-10-20',
        status: 'PARTIALLY_PAID',
        subtotalPaise: 3500000, // ₹35,000.00
        taxPaise: 630000,       // ₹6,300.00
        totalPaise: 4130000,     // ₹41,300.00
        paidPaise: 2000000,      // ₹20,000.00 paid so far
        notes: 'September courier dispatch settlement for 420 student orders',
        approvalStatus: 'APPROVED',
        approvedBy: 'usr-cfo-1',
        approvedAt: '2026-10-06 14:00:00',
        createdBy: 'usr-fin-1',
        splits: [
          { id: 'split-02-a', categoryId: 'cat-ship', subcategory: 'Delhivery Express Surface', accountId: 'acc-5020', desc: 'Outbound courier fulfillment', amountPaise: 3500000, taxPaise: 630000 }
        ]
      },
      {
        id: 'bill-demo-03',
        billNumber: 'BILL-2026-003',
        supplierName: 'HSR Tech Hub Spaces [DEMO]',
        billDate: '2026-10-01',
        dueDate: '2026-10-10',
        status: 'PAID',
        subtotalPaise: 4500000, // ₹45,000.00
        taxPaise: 810000,       // ₹8,100.00
        totalPaise: 5310000,     // ₹53,100.00
        paidPaise: 5310000,
        notes: 'Monthly packing warehouse and component testing bench rent',
        approvalStatus: 'APPROVED',
        approvedBy: 'usr-cfo-1',
        approvedAt: '2026-10-02 11:00:00',
        createdBy: 'usr-fin-1',
        splits: [
          { id: 'split-03-a', categoryId: 'cat-rent', subcategory: 'Office & Warehouse Rent', accountId: 'acc-6070', desc: 'October 2026 Warehouse Rent', amountPaise: 4500000, taxPaise: 810000 }
        ]
      },
      {
        id: 'bill-demo-04',
        billNumber: 'BILL-2026-004',
        supplierName: 'College Outreach Team (Rohan Mehta) [DEMO]',
        billDate: '2026-10-12',
        dueDate: '2026-10-25',
        status: 'UNPAID',
        subtotalPaise: 1850000, // ₹18,500.00
        taxPaise: 92500,        // ₹925.00
        totalPaise: 1942500,     // ₹19,425.00
        paidPaise: 0,
        notes: 'Travel and food reimbursement for PESIT and RVCE campus robotics workshop exhibits',
        approvalStatus: 'PENDING',
        createdBy: 'usr-fin-1',
        splits: [
          { id: 'split-04-a', categoryId: 'cat-trav', subcategory: 'Karnataka College Tech Tour', accountId: 'acc-6010', desc: 'Train fares and local cab travel', amountPaise: 1200000, taxPaise: 60000 },
          { id: 'split-04-b', categoryId: 'cat-mkt', subcategory: 'Student Outreach', accountId: 'acc-6050', desc: 'Workshop demo banner prints & kits', amountPaise: 650000, taxPaise: 32500 }
        ]
      }
    ];

    const insertBill = db.prepare(`
      INSERT OR REPLACE INTO bills_and_expenses 
      (id, bill_number, supplier_name, bill_date, due_date, status, currency, subtotal_paise, tax_paise, total_paise, paid_paise, notes, approval_status, approved_by, approved_at, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertSplit = db.prepare(`
      INSERT OR REPLACE INTO expense_splits
      (id, bill_id, category_id, subcategory, account_id, description, amount_paise, tax_paise)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const b of bills) {
      insertBill.run(b.id, b.billNumber, b.supplierName, b.billDate, b.dueDate, b.status, 'INR', b.subtotalPaise, b.taxPaise, b.totalPaise, b.paidPaise, b.notes, b.approvalStatus, b.approvedBy || null, b.approvedAt || null, b.createdBy);
      for (const sp of b.splits) {
        insertSplit.run(sp.id, b.id, sp.categoryId, sp.subcategory || null, sp.accountId, sp.desc, sp.amountPaise, sp.taxPaise);
      }
    }

    // 7. Demo Payments (Settling bills without double counting expenses)
    const payments = [
      {
        id: 'pay-demo-01',
        paymentNumber: 'PAY-2026-001',
        paymentDate: '2026-10-04',
        paymentType: 'SUPPLIER_PAYMENT',
        amountPaise: 14160000,
        paymentMethod: 'NEFT_RTGS',
        bankAccountId: 'bnk-hdfc-1',
        referenceNumber: 'HDFCN2610049921',
        notes: 'Full payment for Bill BILL-2026-001 (Silicon Distributors)',
        billId: 'bill-demo-01',
        createdBy: 'usr-cfo-1'
      },
      {
        id: 'pay-demo-02',
        paymentNumber: 'PAY-2026-002',
        paymentDate: '2026-10-08',
        paymentType: 'SUPPLIER_PAYMENT',
        amountPaise: 2000000,
        paymentMethod: 'UPI',
        bankAccountId: 'bnk-hdfc-1',
        referenceNumber: 'UPI/2610080012/RapidKart',
        notes: 'Partial advance payment for Bill BILL-2026-002',
        billId: 'bill-demo-02',
        createdBy: 'usr-fin-1'
      },
      {
        id: 'pay-demo-03',
        paymentNumber: 'PAY-2026-003',
        paymentDate: '2026-10-03',
        paymentType: 'SUPPLIER_PAYMENT',
        amountPaise: 5310000,
        paymentMethod: 'NET_BANKING',
        bankAccountId: 'bnk-hdfc-1',
        referenceNumber: 'HDFC-RTGS-RENT-OCT',
        notes: 'October 2026 warehouse rent settlement',
        billId: 'bill-demo-03',
        createdBy: 'usr-cfo-1'
      }
    ];

    const insertPayment = db.prepare(`
      INSERT OR REPLACE INTO payments
      (id, payment_number, payment_date, payment_type, amount_paise, payment_method, bank_account_id, reference_number, notes, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertAlloc = db.prepare(`
      INSERT OR REPLACE INTO payment_allocations
      (id, payment_id, bill_id, allocated_amount_paise)
      VALUES (?, ?, ?, ?)
    `);

    for (const p of payments) {
      insertPayment.run(p.id, p.paymentNumber, p.paymentDate, p.paymentType, p.amountPaise, p.paymentMethod, p.bankAccountId, p.referenceNumber, p.notes, p.createdBy);
      insertAlloc.run('alloc-' + p.id, p.id, p.billId, p.amountPaise);
    }

    // 8. Demo External Sales Orders (Imported from Existing UpVolt Order/Inventory Portal)
    const salesOrders = [
      {
        id: 'ord-imp-001',
        extId: 'UPV-ORD-8812',
        date: '2026-10-02',
        cust: 'Karthik N (IIT Madras Robotics Club)',
        status: 'DELIVERED',
        payStatus: 'PAID',
        grossPaise: 385000, // ₹3,850.00
        discPaise: 35000,   // ₹350.00
        taxPaise: 53390,    // 18% GST on net
        netPaise: 350000,   // ₹3,500.00
        cogsPaise: 180000,  // ₹1,800.00 component cost from inventory
        costSource: 'IMPORTED_PORTAL'
      },
      {
        id: 'ord-imp-002',
        extId: 'UPV-ORD-8813',
        date: '2026-10-03',
        cust: 'Ananya Sharma (BMSCE Bangalore)',
        status: 'DELIVERED',
        payStatus: 'PAID',
        grossPaise: 125000, // ₹1,250.00
        discPaise: 0,
        taxPaise: 19068,
        netPaise: 125000,
        cogsPaise: 62000,   // ₹620.00
        costSource: 'IMPORTED_PORTAL'
      },
      {
        id: 'ord-imp-003',
        extId: 'UPV-ORD-8814',
        date: '2026-10-05',
        cust: 'Vivek Joshi (COEP Pune Embedded Lab)',
        status: 'DELIVERED',
        payStatus: 'PAID',
        grossPaise: 1840000, // ₹18,400.00
        discPaise: 140000,
        taxPaise: 259322,
        netPaise: 1700000,
        cogsPaise: 910000,  // ₹9,100.00
        costSource: 'IMPORTED_PORTAL'
      },
      {
        id: 'ord-imp-004',
        extId: 'UPV-ORD-8815',
        date: '2026-10-08',
        cust: 'Rahul Verma (BITS Pilani Hyderabad)',
        status: 'DELIVERED',
        payStatus: 'UNPAID', // Receivable!
        grossPaise: 2200000, // ₹22,000.00
        discPaise: 0,
        taxPaise: 335593,
        netPaise: 2200000,
        cogsPaise: 1140000,
        costSource: 'IMPORTED_PORTAL'
      },
      {
        id: 'ord-imp-005',
        extId: 'UPV-ORD-8816',
        date: '2026-10-10',
        cust: 'Meera Krishnan (NIT Trichy)',
        status: 'DELIVERED',
        payStatus: 'PAID',
        grossPaise: 490000, // ₹4,900.00
        discPaise: 40000,
        taxPaise: 68644,
        netPaise: 450000,
        cogsPaise: 235000,
        costSource: 'IMPORTED_PORTAL'
      }
    ];

    const insertOrder = db.prepare(`
      INSERT OR REPLACE INTO sales_orders
      (id, external_order_id, order_date, customer_name, delivery_status, payment_status, gross_sales_paise, discount_paise, tax_paise, net_sales_paise, cogs_paise, cost_source, source_system)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const o of salesOrders) {
      insertOrder.run(o.id, o.extId, o.date, o.cust, o.status, o.payStatus, o.grossPaise, o.discPaise, o.taxPaise, o.netPaise, o.cogsPaise, o.costSource, 'UPVOLT_ORDERS_PORTAL_V1');
    }

    // 9. Profit Allocation Plan & Reinvestment Projects (Isolation from operational expenses)
    const allocId = 'alloc-q3-2026';
    db.prepare(`
      INSERT OR REPLACE INTO profit_allocations
      (id, period_name, total_profit_reference_paise, allocated_paise, unallocated_paise, status, approved_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(allocId, 'Q3 FY26 Profit Reinvestment Pool', 50000000, 38000000, 12000000, 'APPROVED', 'usr-cfo-1'); // ₹5,00,000 ref profit

    const reinvestmentProjects = [
      {
        id: 'proj-01',
        allocId,
        name: 'Bulk Microcontroller Direct Sourcing Pool',
        category: 'NEW_INVENTORY_FUNDING',
        planned: 20000000,  // ₹2,00,000.00
        approved: 20000000,
        spent: 12000000,    // ₹1,20,000.00 spent via bill-demo-01
        remaining: 8000000,
        fundingSource: 'RETAINED_EARNINGS',
        targetDate: '2026-11-30',
        status: 'IN_PROGRESS',
        owner: 'Priya Patel (Co-Founder)'
      },
      {
        id: 'proj-02',
        allocId,
        name: 'Tier-2 & Tier-3 College Maker Outreach',
        category: 'EDUCATION_CAMPUS_PARTNERSHIPS',
        planned: 10000000,  // ₹1,00,000.00
        approved: 10000000,
        spent: 650000,      // ₹6,500.00 linked to workshop marketing
        remaining: 9350000,
        fundingSource: 'RETAINED_EARNINGS',
        targetDate: '2026-12-31',
        status: 'IN_PROGRESS',
        owner: 'Rohan Mehta'
      },
      {
        id: 'proj-03',
        allocId,
        name: 'Lab ESD Safe Test & QA Station Upgrade',
        category: 'TOOLS_LAB_EQUIPMENT',
        planned: 8000000,   // ₹80,000.00
        approved: 8000000,
        spent: 0,
        remaining: 8000000,
        fundingSource: 'RETAINED_EARNINGS',
        targetDate: '2026-10-31',
        status: 'APPROVED',
        owner: 'Vikram Singh'
      }
    ];

    const insertProj = db.prepare(`
      INSERT OR REPLACE INTO reinvestment_projects
      (id, allocation_id, name, category, planned_paise, approved_paise, spent_paise, remaining_paise, funding_source, target_date, status, owner)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const pr of reinvestmentProjects) {
      insertProj.run(pr.id, pr.allocId, pr.name, pr.category, pr.planned, pr.approved, pr.spent, pr.remaining, pr.fundingSource, pr.targetDate, pr.status, pr.owner);
    }

    // Link Bill 1 to Project 1 (Inventory funding)
    db.prepare(`
      INSERT OR REPLACE INTO reinvestment_spending_links
      (id, project_id, bill_id, linked_amount_paise, memo)
      VALUES (?, ?, ?, ?, ?)
    `).run('link-demo-01', 'proj-01', 'bill-demo-01', 12000000, 'Component inventory batch from Silicon Distributors');

    // 10. Budgets for October 2026
    const budgets = [
      ['bgt-oct-mkt', '2026-10', 'cat-mkt', 3000000, 80], // ₹30,000
      ['bgt-oct-ship', '2026-10', 'cat-ship', 5000000, 85], // ₹50,000
      ['bgt-oct-trav', '2026-10', 'cat-trav', 2500000, 75], // ₹25,000
      ['bgt-oct-rent', '2026-10', 'cat-rent', 5000000, 90], // ₹50,000
      ['bgt-oct-soft', '2026-10', 'cat-soft', 1500000, 80]  // ₹15,000
    ];

    const insertBudget = db.prepare(`
      INSERT OR REPLACE INTO budgets (id, period_month, category_id, budget_paise, alert_threshold_percentage)
      VALUES (?, ?, ?, ?, ?)
    `);

    for (const b of budgets) {
      insertBudget.run(b[0], b[1], b[2], b[3], b[4]);
    }

    // 11. Initial Audit Logs
    const auditLogs = [
      ['aud-01', '2026-10-01 09:00:00', 'usr-cfo-1', 'Aarav Sharma', 'CFO_ADMIN', 'INIT_SYSTEM', 'SETTINGS', 'SYSTEM', '127.0.0.1', '{"note":"Initialized UpVolt CFO Portal database schema"}'],
      ['aud-02', '2026-10-02 10:30:00', 'usr-cfo-1', 'Aarav Sharma', 'CFO_ADMIN', 'APPROVE_BILL', 'BILL', 'bill-demo-01', '127.0.0.1', '{"amount":"₹1,41,600.00","supplier":"Silicon Distributors"}'],
      ['aud-03', '2026-10-04 11:15:00', 'usr-cfo-1', 'Aarav Sharma', 'CFO_ADMIN', 'RECORD_PAYMENT', 'PAYMENT', 'pay-demo-01', '127.0.0.1', '{"amount":"₹1,41,600.00","method":"NEFT_RTGS"}']
    ];

    const insertAudit = db.prepare(`
      INSERT OR REPLACE INTO audit_logs (id, timestamp, user_id, user_name, user_role, action, entity_type, entity_id, ip_address, details_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const al of auditLogs) {
      insertAudit.run(al[0], al[1], al[2], al[3], al[4], al[5], al[6], al[7], al[8], al[9]);
    }

    console.log('--- Demo Data Seeding Completed Successfully ---');
  });
}

// Run immediately if executed directly
if (require.main === module) {
  seedDemoData();
}
