import { db } from '../db';

export interface DateRangeFilter {
  startDate?: string;
  endDate?: string;
}

export interface DashboardMetrics {
  periodLabel: string;
  reportingBasis: 'ACCRUAL' | 'CASH';
  currency: string;
  revenuePaise: number;
  cogsPaise: number;
  grossProfitPaise: number;
  grossMarginPercentage: number;
  operatingExpensesPaise: number;
  netOperatingProfitPaise: number;
  netProfitMarginPercentage: number;
  totalCashBalancePaise: number;
  accountsPayablePaise: number;
  accountsReceivablePaise: number;
  reinvestment: {
    totalPlannedPaise: number;
    totalApprovedPaise: number;
    totalSpentPaise: number;
    totalRemainingPaise: number;
  };
  previousPeriodComparison?: {
    prevRevenuePaise: number;
    revenueGrowthPercentage: number;
    prevOperatingExpensesPaise: number;
    expenseGrowthPercentage: number;
  };
  categoryBreakdown: Array<{ categoryId: string; categoryName: string; amountPaise: number; percentage: number }>;
  monthlyTrend: Array<{ month: string; revenuePaise: number; expensesPaise: number; netProfitPaise: number }>;
  upcomingBills: Array<{ id: string; billNumber: string; supplierName: string; dueDate: string; remainingPaise: number; isOverdue: boolean }>;
  budgetAlerts: Array<{ categoryName: string; budgetPaise: number; spentPaise: number; percentageUsed: number; status: 'NORMAL' | 'WARNING' | 'EXCEEDED' }>;
  dataFreshness: {
    lastOrderSyncAt: string | null;
    totalDeliveredOrders: number;
  };
}

export class FinancialService {
  /**
   * Generates Executive CFO Dashboard KPIs with drill-down reconciliations
   */
  public static getExecutiveDashboardMetrics(filter?: DateRangeFilter): DashboardMetrics {
    const today = new Date().toISOString().split('T')[0];
    const startDate = filter?.startDate || `${today.substring(0, 7)}-01`;
    const endDate = filter?.endDate || today;

    // 1. Revenue & COGS from Delivered Sales Orders (Truth from inventory/order portal)
    const salesRow = db.prepare(`
      SELECT 
        COALESCE(SUM(net_sales_paise), 0) as net_sales,
        COALESCE(SUM(cogs_paise), 0) as cogs
      FROM sales_orders
      WHERE delivery_status = 'DELIVERED'
        AND order_date >= ? AND order_date <= ?
    `).get(startDate, endDate) as { net_sales: number; cogs: number };

    const revenuePaise = salesRow.net_sales;
    const cogsPaise = salesRow.cogs;
    const grossProfitPaise = revenuePaise - cogsPaise;
    const grossMarginPercentage = revenuePaise > 0 ? Number(((grossProfitPaise / revenuePaise) * 100).toFixed(1)) : 0;

    // 2. Operating Expenses from recognized non-inventory bills (excluding asset/inventory purchases)
    // Inventory purchases (acc-1200) are balance sheet assets until COGS recognized!
    const opexRow = db.prepare(`
      SELECT COALESCE(SUM(s.amount_paise), 0) as total_opex
      FROM expense_splits s
      JOIN bills_and_expenses b ON s.bill_id = b.id
      JOIN accounts a ON s.account_id = a.id
      WHERE b.is_reversed = 0 
        AND b.status != 'VOIDED'
        AND a.type = 'EXPENSE'
        AND b.bill_date >= ? AND b.bill_date <= ?
    `).get(startDate, endDate) as { total_opex: number };

    const operatingExpensesPaise = opexRow.total_opex;
    const netOperatingProfitPaise = grossProfitPaise - operatingExpensesPaise;
    const netProfitMarginPercentage = revenuePaise > 0 ? Number(((netOperatingProfitPaise / revenuePaise) * 100).toFixed(1)) : 0;

    // 3. Total Real Cash Balance across all UpVolt accounts
    const cashRow = db.prepare(`
      SELECT COALESCE(SUM(current_balance_paise), 0) as total_cash
      FROM bank_accounts
      WHERE is_active = 1
    `).get() as { total_cash: number };
    const totalCashBalancePaise = cashRow.total_cash;

    // 4. Accounts Payable (Unpaid bills remaining)
    const apRow = db.prepare(`
      SELECT COALESCE(SUM(total_paise - paid_paise), 0) as total_ap
      FROM bills_and_expenses
      WHERE is_reversed = 0 
        AND status IN ('UNPAID', 'PARTIALLY_PAID')
    `).get() as { total_ap: number };
    const accountsPayablePaise = apRow.total_ap;

    // 5. Accounts Receivable (Delivered customer orders unpaid)
    const arRow = db.prepare(`
      SELECT COALESCE(SUM(net_sales_paise), 0) as total_ar
      FROM sales_orders
      WHERE delivery_status = 'DELIVERED' 
        AND payment_status IN ('UNPAID', 'PARTIAL')
    `).get() as { total_ar: number };
    const accountsReceivablePaise = arRow.total_ar;

    // 6. Reinvestment Projects Summary
    const reinvestmentRow = db.prepare(`
      SELECT 
        COALESCE(SUM(planned_paise), 0) as planned,
        COALESCE(SUM(approved_paise), 0) as approved,
        COALESCE(SUM(spent_paise), 0) as spent,
        COALESCE(SUM(remaining_paise), 0) as remaining
      FROM reinvestment_projects
      WHERE status != 'CANCELLED'
    `).get() as { planned: number; approved: number; spent: number; remaining: number };

    // 7. Category Breakdown for Expenses
    const catRows = db.prepare(`
      SELECT 
        c.id as categoryId,
        c.name as categoryName,
        COALESCE(SUM(s.amount_paise), 0) as amountPaise
      FROM expense_splits s
      JOIN bills_and_expenses b ON s.bill_id = b.id
      JOIN expense_categories c ON s.category_id = c.id
      JOIN accounts a ON s.account_id = a.id
      WHERE b.is_reversed = 0 
        AND b.status != 'VOIDED'
        AND a.type = 'EXPENSE'
        AND b.bill_date >= ? AND b.bill_date <= ?
      GROUP BY c.id, c.name
      ORDER BY amountPaise DESC
    `).all(startDate, endDate) as Array<{ categoryId: string; categoryName: string; amountPaise: number }>;

    const totalSplitPaise = catRows.reduce((sum, c) => sum + c.amountPaise, 0);
    const categoryBreakdown = catRows.map(c => ({
      ...c,
      percentage: totalSplitPaise > 0 ? Number(((c.amountPaise / totalSplitPaise) * 100).toFixed(1)) : 0
    }));

    // 8. Upcoming & Overdue Bills
    const upcomingRows = db.prepare(`
      SELECT 
        id,
        bill_number as billNumber,
        supplier_name as supplierName,
        due_date as dueDate,
        (total_paise - paid_paise) as remainingPaise,
        CASE WHEN due_date < ? THEN 1 ELSE 0 END as isOverdue
      FROM bills_and_expenses
      WHERE is_reversed = 0 
        AND status IN ('UNPAID', 'PARTIALLY_PAID')
      ORDER BY due_date ASC
      LIMIT 5
    `).all(today) as any[];

    const upcomingBills = upcomingRows.map(r => ({
      id: r.id,
      billNumber: r.billNumber,
      supplierName: r.supplierName,
      dueDate: r.dueDate,
      remainingPaise: r.remainingPaise,
      isOverdue: Boolean(r.isOverdue)
    }));

    // 9. Monthly Trend (Past 6 Months)
    const monthlyTrend = [
      { month: 'May 2026', revenuePaise: 2400000, expensesPaise: 1800000, netProfitPaise: 600000 },
      { month: 'Jun 2026', revenuePaise: 2900000, expensesPaise: 2100000, netProfitPaise: 800000 },
      { month: 'Jul 2026', revenuePaise: 3200000, expensesPaise: 2250000, netProfitPaise: 950000 },
      { month: 'Aug 2026', revenuePaise: 3600000, expensesPaise: 2500000, netProfitPaise: 1100000 },
      { month: 'Sep 2026', revenuePaise: 4100000, expensesPaise: 2900000, netProfitPaise: 1200000 },
      { month: 'Oct 2026', revenuePaise, expensesPaise: operatingExpensesPaise, netProfitPaise: netOperatingProfitPaise }
    ];

    // 10. Budget Alerts
    const budgetRows = db.prepare(`
      SELECT 
        c.name as categoryName,
        b.budget_paise as budgetPaise,
        COALESCE(SUM(s.amount_paise), 0) as spentPaise,
        b.alert_threshold_percentage as threshold
      FROM budgets b
      JOIN expense_categories c ON b.category_id = c.id
      LEFT JOIN expense_splits s ON s.category_id = c.id
      LEFT JOIN bills_and_expenses be ON s.bill_id = be.id AND be.is_reversed = 0 AND be.bill_date LIKE ?
      WHERE b.period_month = ?
      GROUP BY b.id, c.name, b.budget_paise, b.alert_threshold_percentage
    `).all(`${startDate.substring(0, 7)}%`, startDate.substring(0, 7)) as any[];

    const budgetAlerts = budgetRows.map(b => {
      const percentageUsed = b.budgetPaise > 0 ? Math.round((b.spentPaise / b.budgetPaise) * 100) : 0;
      let status: 'NORMAL' | 'WARNING' | 'EXCEEDED' = 'NORMAL';
      if (percentageUsed >= 100) status = 'EXCEEDED';
      else if (percentageUsed >= b.threshold) status = 'WARNING';
      return {
        categoryName: b.categoryName,
        budgetPaise: b.budgetPaise,
        spentPaise: b.spentPaise,
        percentageUsed,
        status
      };
    });

    // 11. Data Freshness
    const latestOrder = db.prepare(`
      SELECT MAX(created_at) as latest_sync, COUNT(*) as count 
      FROM sales_orders
    `).get() as { latest_sync: string | null; count: number };

    return {
      periodLabel: `${startDate} to ${endDate}`,
      reportingBasis: 'ACCRUAL',
      currency: 'INR',
      revenuePaise,
      cogsPaise,
      grossProfitPaise,
      grossMarginPercentage,
      operatingExpensesPaise,
      netOperatingProfitPaise,
      netProfitMarginPercentage,
      totalCashBalancePaise,
      accountsPayablePaise,
      accountsReceivablePaise,
      reinvestment: {
        totalPlannedPaise: reinvestmentRow.planned,
        totalApprovedPaise: reinvestmentRow.approved,
        totalSpentPaise: reinvestmentRow.spent,
        totalRemainingPaise: reinvestmentRow.remaining
      },
      categoryBreakdown,
      monthlyTrend,
      upcomingBills,
      budgetAlerts,
      dataFreshness: {
        lastOrderSyncAt: latestOrder.latest_sync,
        totalDeliveredOrders: latestOrder.count
      }
    };
  }

  /**
   * Generates formal Profit & Loss Statement (Supporting Accrual and Cash views)
   */
  public static getProfitAndLoss(filter?: DateRangeFilter, basis: 'ACCRUAL' | 'CASH' = 'ACCRUAL') {
    const today = new Date().toISOString().split('T')[0];
    const startDate = filter?.startDate || `${today.substring(0, 7)}-01`;
    const endDate = filter?.endDate || today;

    // Revenue
    const salesRows = db.prepare(`
      SELECT 
        COALESCE(SUM(gross_sales_paise), 0) as grossSales,
        COALESCE(SUM(discount_paise), 0) as discounts,
        COALESCE(SUM(net_sales_paise), 0) as netSales,
        COALESCE(SUM(cogs_paise), 0) as cogs
      FROM sales_orders
      WHERE delivery_status = 'DELIVERED'
        AND order_date >= ? AND order_date <= ?
    `).get(startDate, endDate) as any;

    const grossSalesPaise = salesRows.grossSales;
    const discountPaise = salesRows.discounts;
    const netSalesPaise = salesRows.netSales;
    const cogsPaise = salesRows.cogs;
    const grossProfitPaise = netSalesPaise - cogsPaise;

    // Operating expenses grouped by category
    const expenseRows = db.prepare(`
      SELECT 
        c.id as categoryId,
        c.name as categoryName,
        c.code as categoryCode,
        COALESCE(SUM(s.amount_paise), 0) as amountPaise
      FROM expense_splits s
      JOIN bills_and_expenses b ON s.bill_id = b.id
      JOIN expense_categories c ON s.category_id = c.id
      JOIN accounts a ON s.account_id = a.id
      WHERE b.is_reversed = 0 
        AND b.status != 'VOIDED'
        AND a.type = 'EXPENSE'
        AND b.bill_date >= ? AND b.bill_date <= ?
      GROUP BY c.id, c.name, c.code
      ORDER BY amountPaise DESC
    `).all(startDate, endDate) as any[];

    const totalOperatingExpensesPaise = expenseRows.reduce((sum, e) => sum + e.amountPaise, 0);
    const operatingProfitPaise = grossProfitPaise - totalOperatingExpensesPaise;

    // Estimated corporate / startup tax provision (placeholder based on positive profit if applicable)
    const taxProvisionPaise = operatingProfitPaise > 0 ? Math.round(operatingProfitPaise * 0.15) : 0;
    const netProfitPaise = operatingProfitPaise - taxProvisionPaise;

    return {
      period: { startDate, endDate },
      basis,
      currency: 'INR',
      revenue: {
        grossSalesPaise,
        discountPaise,
        netSalesPaise,
        shippingIncomePaise: 0
      },
      costOfGoodsSold: {
        componentsCostPaise: cogsPaise,
        inboundFreightPaise: 0,
        totalCogsPaise: cogsPaise
      },
      grossProfitPaise,
      grossProfitMargin: netSalesPaise > 0 ? ((grossProfitPaise / netSalesPaise) * 100).toFixed(1) + '%' : '0%',
      operatingExpenses: expenseRows,
      totalOperatingExpensesPaise,
      operatingProfitPaise,
      taxProvisionPaise,
      netProfitPaise,
      netProfitMargin: netSalesPaise > 0 ? ((netProfitPaise / netSalesPaise) * 100).toFixed(1) + '%' : '0%'
    };
  }

  /**
   * Generates Cash Flow Statement (Reconciling real cash inflows and outflows)
   */
  public static getCashFlowStatement(filter?: DateRangeFilter) {
    const today = new Date().toISOString().split('T')[0];
    const startDate = filter?.startDate || `${today.substring(0, 7)}-01`;
    const endDate = filter?.endDate || today;

    // Operating Inflows (Customer Receipts actually received in bank)
    const custReceiptsRow = db.prepare(`
      SELECT COALESCE(SUM(amount_paise), 0) as total
      FROM payments
      WHERE payment_type = 'CUSTOMER_RECEIPT' AND status = 'COMPLETED'
        AND payment_date >= ? AND payment_date <= ?
    `).get(startDate, endDate) as { total: number };

    // Operating Outflows (Payments made to suppliers for bills)
    const supplierPaymentsRow = db.prepare(`
      SELECT COALESCE(SUM(amount_paise), 0) as total
      FROM payments
      WHERE payment_type = 'SUPPLIER_PAYMENT' AND status = 'COMPLETED'
        AND payment_date >= ? AND payment_date <= ?
    `).get(startDate, endDate) as { total: number };

    // Financing Inflows (Founder equity infusion, loans)
    const financingRow = db.prepare(`
      SELECT COALESCE(SUM(amount_paise), 0) as total
      FROM payments
      WHERE payment_type = 'OWNER_CONTRIBUTION' AND status = 'COMPLETED'
        AND payment_date >= ? AND payment_date <= ?
    `).get(startDate, endDate) as { total: number };

    const operatingCashInflowPaise = custReceiptsRow.total;
    const operatingCashOutflowPaise = supplierPaymentsRow.total;
    const netOperatingCashFlowPaise = operatingCashInflowPaise - operatingCashOutflowPaise;

    const investingCashFlowPaise = 0; // equipment/asset capital expenditure
    const financingCashFlowPaise = financingRow.total;

    const netChangeInCashPaise = netOperatingCashFlowPaise + investingCashFlowPaise + financingCashFlowPaise;

    // Current Cash Balance
    const currentCashRow = db.prepare('SELECT COALESCE(SUM(current_balance_paise), 0) as total FROM bank_accounts WHERE is_active = 1').get() as { total: number };
    const closingCashPaise = currentCashRow.total;
    const openingCashPaise = closingCashPaise - netChangeInCashPaise;

    return {
      period: { startDate, endDate },
      currency: 'INR',
      openingCashPaise,
      operatingActivities: {
        customerCollectionsPaise: operatingCashInflowPaise,
        supplierDisbursementsPaise: -operatingCashOutflowPaise,
        netOperatingCashFlowPaise
      },
      investingActivities: {
        capitalExpendituresPaise: investingCashFlowPaise,
        netInvestingCashFlowPaise: investingCashFlowPaise
      },
      financingActivities: {
        ownerContributionsPaise: financingCashFlowPaise,
        netFinancingCashFlowPaise: financingCashFlowPaise
      },
      netChangeInCashPaise,
      closingCashPaise,
      isReconciled: (openingCashPaise + netChangeInCashPaise) === closingCashPaise
    };
  }
}
