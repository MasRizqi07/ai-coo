import { PaymentMethod, BusinessType, Role, SaleStatus, PaymentStatus, ShiftStatus } from './enums';

export interface ApiResponse<T> {
  data: T;
  meta?: ApiMeta;
}

export interface ApiMeta {
  nextCursor: string | null;
  total?: number;
}

export interface Customer {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  totalSpent: number;
  kasbonBalance?: number;
  lastPurchaseAt?: Date | string | null;
  createdAt: Date | string;
}

export interface Product {
  id: string;
  name: string;
  sku?: string | null;
  category?: string | null;
  price: number;
  costPrice?: number | null;
  stockQuantity: number;
  minStockLevel: number;
  createdAt: Date | string;
  updatedAt?: Date | string;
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
  amount: number;
  paymentMethod: PaymentMethod;
  notes?: string | null;
  paidAt: Date | string;
}

export interface Sale {
  id: string;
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
  openingFloat: number;
  expectedCash?: number | null;
  actualCash?: number | null;
  discrepancy?: number | null;
  notes?: string | null;
  status: ShiftStatus;
  openedAt: Date | string;
  closedAt?: Date | string | null;
  systemCashSales?: number;
  cashSalesCount?: number;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: Role;
  companyId: string;
  company: {
    id: string;
    name: string;
    businessType: BusinessType;
    phone?: string | null;
    address?: string | null;
  };
}

export interface DailyRevenuePoint {
  date: string;
  displayDate: string;
  revenue: number;
  grossProfit?: number;
  salesCount: number;
}

export interface DashboardStatsResponse {
  totalRevenue: number;
  grossProfit?: number;
  unpaidKasbonTotal?: number;
  activeCustomersCount: number;
  lowStockAlertsCount: number;
  todaySalesCount: number;
}

export interface DashboardChartsResponse {
  revenueTrend: DailyRevenuePoint[];
  totalWeekRevenue: number;
  revenueChangePct: number;
  days?: number;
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
  targetName: string;
  action: string;
  reason: string;
  whatsappMessage?: string;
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
}

export interface FastMovingProductStat {
  productId: string;
  name: string;
  unitsSold: number;
  revenue: number;
  stockQuantity: number;
  daysOfStockLeft: number | null;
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
