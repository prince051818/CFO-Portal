export type UserRole = 
  | 'CFO_ADMIN'
  | 'FOUNDER_MANAGEMENT'
  | 'FINANCE_STAFF'
  | 'OPERATIONS_READONLY'
  | 'AUDITOR';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
}

export type BillStatus = 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'VOIDED' | 'REVERSED';
export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface ExpenseSplit {
  id: string;
  billId?: string;
  categoryId: string;
  categoryName?: string;
  subcategory?: string;
  accountId?: string;
  description: string;
  amountPaise: number;
  taxPaise: number;
  projectId?: string;
}

export interface BillAndExpense {
  id: string;
  billNumber: string;
  supplierName: string;
  billDate: string;
  dueDate: string;
  status: BillStatus;
  currency: string;
  subtotalPaise: number;
  taxPaise: number;
  totalPaise: number;
  paidPaise: number;
  notes?: string;
  isRecurring: boolean;
  recurringFrequency?: 'MONTHLY' | 'QUARTERLY' | 'YEARLY';
  approvalStatus: ApprovalStatus;
  approvedBy?: string;
  approvedAt?: string;
  rejectionReason?: string;
  reversalReason?: string;
  isReversed: boolean;
  reversedAt?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  splits?: ExpenseSplit[];
  attachmentsCount?: number;
}

export interface BankAccount {
  id: string;
  accountName: string;
  accountNumberMasked: string;
  bankName: string;
  accountType: 'CHECKING' | 'SAVINGS' | 'CASH' | 'ESCROW';
  currency: string;
  openingBalancePaise: number;
  currentBalancePaise: number;
  glAccountId: string;
  glAccountName?: string;
  isActive: boolean;
}

export interface ReinvestmentProject {
  id: string;
  name: string;
  category: string;
  plannedPaise: number;
  approvedPaise: number;
  spentPaise: number;
  remainingPaise: number;
  fundingSource: string;
  targetDate: string;
  status: 'PLANNED' | 'APPROVED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  owner: string;
  notes?: string;
  createdAt: string;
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
  categoryBreakdown: Array<{ categoryId: string; categoryName: string; amountPaise: number; percentage: number }>;
  monthlyTrend: Array<{ month: string; revenuePaise: number; expensesPaise: number; netProfitPaise: number }>;
  upcomingBills: Array<{ id: string; billNumber: string; supplierName: string; dueDate: string; remainingPaise: number; isOverdue: boolean }>;
  budgetAlerts: Array<{ categoryName: string; budgetPaise: number; spentPaise: number; percentageUsed: number; status: 'NORMAL' | 'WARNING' | 'EXCEEDED' }>;
  dataFreshness: {
    lastOrderSyncAt: string | null;
    totalDeliveredOrders: number;
  };
}
