import {
  ActionExecutionStatus,
  BusinessType,
  ExpenseCategory,
  InventoryMovementType,
  PaymentMethod,
  Role,
} from '../enums';

export * from './auth.dto';

export interface CreateCustomerDto {
  name: string;
  phone?: string;
  email?: string;
  address?: string;
}

export interface UpdateCustomerDto {
  name?: string;
  phone?: string;
  email?: string;
  address?: string;
}

export interface CreateProductDto {
  name: string;
  sku?: string;
  barcode?: string;
  unit?: string;
  category?: string;
  price: number;
  costPrice?: number;
  stockQuantity: number;
  minStockLevel?: number;
}

export interface UpdateProductDto {
  name?: string;
  sku?: string;
  barcode?: string;
  unit?: string;
  category?: string;
  price?: number;
  costPrice?: number | null;
  minStockLevel?: number;
}

export interface RestockProductDto {
  quantity: number;
  unitCost?: number;
  notes?: string;
}

export interface AdjustStockDto {
  newQuantity: number;
  type: InventoryMovementType.ADJUSTMENT | InventoryMovementType.STOCK_OPNAME;
  notes: string;
}

export interface CreateSaleDto {
  customerId?: string | null;
  paymentMethod?: PaymentMethod;
  paidAmount?: number;
  changeAmount?: number;
  discountAmount?: number;
  dueDate?: string | null;
  notes?: string;
  items: Array<{
    productId: string;
    quantity: number;
  }>;
}

export interface VoidSaleDto {
  reason: string;
}

export interface SettleKasbonDto {
  amount: number;
  paymentMethod?: PaymentMethod.CASH | PaymentMethod.QRIS | PaymentMethod.TRANSFER;
  notes?: string;
}

export interface OpenShiftDto {
  openingFloat: number;
  notes?: string;
}

export interface CloseShiftDto {
  actualCash: number;
  notes?: string;
}

export interface CreateExpenseDto {
  category: ExpenseCategory;
  amount: number;
  paymentMethod?: PaymentMethod.CASH | PaymentMethod.QRIS | PaymentMethod.TRANSFER;
  description: string;
  occurredAt?: string;
}

export interface CreateTeamMemberDto {
  name: string;
  email: string;
  password: string;
  role?: Role;
}

export interface UpdateTeamMemberDto {
  name?: string;
  role?: Role;
  isActive?: boolean;
}

export interface ResetTeamPasswordDto {
  newPassword: string;
}

export interface UpdateInsightActionStatusDto {
  status: ActionExecutionStatus;
  notes?: string;
}

export interface UpdateCompanyDto {
  name?: string;
  businessType?: BusinessType;
  phone?: string;
  address?: string;
  receiptFooter?: string;
  taxRatePct?: number;
  defaultLowStockLevel?: number;
  defaultKasbonLimit?: number | null;
}
