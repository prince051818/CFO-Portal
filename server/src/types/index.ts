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
  createdAt: string;
}

export type AccountType = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'REVENUE' | 'EXPENSE';
export type NormalBalance = 'DEBIT' | 'CREDIT';

export interface Account {
  id: string;
  code: string;
  name: string;
  type: AccountType;
  subType: string;
  normalBalance: NormalBalance;
  description?: string;
  isActive: boolean;
}

export type BillStatus = 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'VOIDED' | 'REVERSED';
export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface ExpenseSplit {
  id: string;
  billId: string;
  categoryId: string;
  categoryName?: string;
  subcategory?: string;
  accountId: string;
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

export type PaymentType = 
  | 'SUPPLIER_PAYMENT' 
  | 'CUSTOMER_RECEIPT' 
  | 'INTERNAL_TRANSFER' 
  | 'OWNER_CONTRIBUTION' 
  | 'LOAN_REPAYMENT'
  | 'TAX_PAYMENT'
  | 'REFUND';

export type PaymentMethod = 
  | 'UPI' 
  | 'NEFT_RTGS' 
  | 'NET_BANKING' 
  | 'DEBIT_CREDIT_CARD' 
  | 'CASH' 
  | 'CHEQUE';

export interface Payment {
  id: string;
  paymentNumber: string;
  paymentDate: string;
  paymentType: PaymentType;
  amountPaise: number;
  paymentMethod: PaymentMethod;
  bankAccountId: string;
  bankAccountName?: string;
  referenceNumber?: string;
  notes?: string;
  status: 'COMPLETED' | 'VOIDED';
  createdBy: string;
  createdAt: string;
}

export interface BankAccount {
  id: string;
  accountName: string;
  accountNumberMasked: string;
  bankName: string;
  accountType: 'CHECKING' | 'SAVINGS' | 'CASH' | 'ESCROW';
  currency: string;
  currentBalancePaise: number;
  isActive: boolean;
}

export interface SalesOrder {
  id: string;
  externalOrderId: string;
  orderDate: string;
  customerName: string;
  deliveryStatus: 'DELIVERED' | 'RETURNED' | 'CANCELLED';
  paymentStatus: 'PAID' | 'UNPAID' | 'PARTIAL';
  grossSalesPaise: number;
  discountPaise: number;
  taxPaise: number;
  netSalesPaise: number;
  cogsPaise: number;
  costSource: 'IMPORTED_PORTAL' | 'STANDARD_COST' | 'PENDING_REVIEW';
  importBatchId?: string;
  sourceSystem: string;
  createdAt: string;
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

export interface AuditLog {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  action: string;
  entityType: string;
  entityId: string;
  ipAddress?: string;
  detailsJson?: string;
}

export interface CompanySettings {
  companyName: string;
  currency: string;
  timezone: string;
  defaultGstRate: number;
  fiscalYearStartMonth: number; // 4 for April in India
  accountingBasis: 'ACCRUAL' | 'CASH';
  inventoryValuationMethod: 'FIFO' | 'WEIGHTED_AVERAGE';
}
