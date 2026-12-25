import {
  ActionExecutionStatus,
  BusinessType,
  ExpenseCategory,
  InventoryMovementType,
  PaymentMethod,
  PaymentStatus,
  Role,
  SaleStatus,
  ShiftStatus,
} from './enums';

export interface ApiResponse<T> {
  data: T;
  meta?: ApiMeta;
}

export interface ApiMeta {
  nextCursor: string | null;
  total?: number;
}

export interface AuthResponse {
  accessToken: string;
  /** @deprecated Kept temporarily for backward compatibility with older clients */
  access_token?: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: Role;
    companyId: string;
  };
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  lastLoginAt?: Date | string | null;
  createdAt: Date | string;
}

export interface Customer {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  totalSpent: number;
  kasbonBalance: number;
  lastPurchaseAt?: Date | string | null;
  createdAt: Date | string;
}

export interface Product {
  id: string;
  name: string;
  sku?: string | null;
  barcode?: string | null;
  unit: string;
  category?: string | null;
  price: number;
  costPrice?: number | null;
  stockQuantity: number;
  minStockLevel: number;
  createdAt: Date | string;
  updatedAt?: Date | string;
}

export interface ProductAlertSummary {
  criticalCount: number;
  lowStockCount: number;
  totalActiveProducts: number;
}

export interface InventoryMovementRecord {
  id: string;
  productId: string;
  type: InventoryMovementType;
  quantityDelta: number;
  stockBefore: number;
  stockAfter: number;
  unitCost?: number | null;
  referenceId?: string | null;
  notes?: string | null;
  actorName?: string | null;
  createdAt: Date | string;
}

export interface SaleItem {
  id?: string;
  saleId?: string;
  productId: string | null;
  quantity: number;
  priceAtSale: number;
  costAtSale?: number | null;
  product?: {
    name: string;
  } | null;
}

export interface KasbonPaymentRecord {
  id: string;
  saleId: string;
  shiftId?: string | null;
  amount: number;
  paymentMethod: PaymentMethod;
  notes?: string | null;
  paidAt: Date | string;
  voidedAt?: Date | string | null;
}

export interface Sale {
  id: string;
  receiptNumber?: string | null;
  subtotalAmount?: number | null;
  discountAmount?: number;
  taxAmount?: number;
  amount: number;
  paymentMethod: PaymentMethod;
  status?: SaleStatus;
  paymentStatus?: PaymentStatus;
  paidAmount?: number | null;
  changeAmount?: number | null;
  dueDate?: Date | string | null;
  voidedAt?: Date | string | null;
  voidReason?: string | null;
  shiftId?: string | null;
  cashierId?: string | null;
  cashierName?: string | null;
  notes?: string | null;
  date: Date | string;
  customerId?: string | null;
  customer?: {
    id: string;
    name: string;
    phone?: string | null;
  } | null;
  items?: SaleItem[];
  kasbonPayments?: KasbonPaymentRecord[];
}

export interface CashierShift {
  id: string;
  companyId: string;
  userId: string;
  cashierName?: string | null;
  closedByUserId?: string | null;
  openingFloat: number;
  expectedCash?: number | null;
  actualCash?: number | null;
  discrepancy?: number | null;
  qrisTotal?: number | null;
  transferTotal?: number | null;
  kasbonTotal?: number | null;
  cashExpenseTotal?: number | null;
  voidTotal?: number | null;
  notes?: string | null;
  status: ShiftStatus;
  openedAt: Date | string;
  closedAt?: Date | string | null;
  systemCashSales?: number;
  cashSalesCount?: number;
  kasbonCashCollected?: number;
}

export interface ExpenseRecord {
  id: string;
  companyId: string;
  shiftId?: string | null;
  recordedByUserId?: string | null;
  recordedByName?: string | null;
  category: ExpenseCategory;
  amount: number;
  paymentMethod: PaymentMethod;
  description: string;
  businessDateWib: string;
  occurredAt: Date | string;
  createdAt: Date | string;
}

export interface CompanyProfileResponse {
  id: string;
  name: string;
  businessType: BusinessType;
  phone?: string | null;
  address?: string | null;
  receiptFooter?: string | null;
  taxRatePct?: number;
  defaultLowStockLevel?: number;
  defaultKasbonLimit?: number | null;
  onboardingCompletedAt?: Date | string | null;
  _count?: {
    products: number;
    customers: number;
    sales: number;
    users?: number;
  };
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: Role;
  companyId: string;
  company: CompanyProfileResponse;
}

export interface DailyRevenuePoint {
  date: string;
  displayDate: string;
  revenue: number;
  grossProfit?: number;
  expenses?: number;
  netProfit?: number;
  salesCount: number;
}

export interface DashboardStatsResponse {
  totalRevenue: number;
  todayRevenue?: number;
  todayExpenses?: number;
  grossProfit?: number | null;
  totalExpenses?: number;
  netProfit?: number | null;
  unpaidKasbonTotal: number;
  activeCustomersCount: number;
  lowStockAlertsCount: number;
  criticalStockAlertsCount?: number;
  todaySalesCount: number;
  activeShift?: {
    id: string;
    cashierName: string;
    openedAt: string;
    expectedCash: number;
  } | null;
  overdueKasbon?: Array<{
    saleId: string;
    receiptNumber?: string | null;
    customerName: string;
    customerPhone?: string | null;
    remainingAmount: number;
    dueDate?: string | null;
    saleDate: string;
  }>;
}

export interface DashboardChartsResponse {
  revenueTrend: DailyRevenuePoint[];
  totalPeriodRevenue: number;
  /** @deprecated Alias kept for backward compatibility */
  totalWeekRevenue: number;
  revenueChangePct: number;
  days: number;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
}

export interface InsightActionItem {
  targetType: 'CUSTOMER' | 'PRODUCT' | 'INVENTORY' | 'OTHER';
  targetId?: string | null;
  targetName: string;
  action: string;
  reason: string;
  whatsappMessage?: string | null;
  executionStatus?: ActionExecutionStatus;
  completedAt?: string | null;
}

export interface InsightPayload {
  id?: string;
  summary: string;
  risks: string[];
  opportunities: string[];
  actionItems: InsightActionItem[];
  generatedAt?: string;
  isStale?: boolean;
  source?: 'cache' | 'database' | 'openai' | 'deterministic';
  modelUsed?: string | null;
  promptTokens?: number | null;
  completionTokens?: number | null;
}

export interface FastMovingProductStat {
  productId: string;
  name: string;
  unitsSold: number;
  revenue: number;
  stockQuantity: number;
  daysOfStockLeft: number | null;
}

export interface ProjectionRebuildResponse {
  companyId: string;
  salesProcessed: number;
  kasbonPaymentsProcessed: number;
  expensesProcessed: number;
  dailySummariesWritten: number;
  productVelocitiesWritten: number;
  cashflowSummariesWritten: number;
  rebuiltAt: string;
}

export interface HealthStatusResponse {
  status: 'ok' | 'degraded';
  timestamp: string;
  latencyMs: number;
  services: {
    database: { status: 'up' | 'down'; latencyMs: number };
    redis: { status: 'up' | 'down' | 'disabled' };
  };
}
