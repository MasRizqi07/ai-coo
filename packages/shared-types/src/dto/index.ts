import { BusinessType, PaymentMethod } from '../enums';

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
  category?: string;
  price: number;
  costPrice?: number;
  stockQuantity: number;
  minStockLevel?: number;
}

export interface UpdateProductDto {
  name?: string;
  sku?: string;
  category?: string;
  price?: number;
  costPrice?: number | null;
  minStockLevel?: number;
}

export interface RestockProductDto {
  quantity: number;
}

export interface CreateSaleDto {
  customerId?: string | null;
  paymentMethod?: PaymentMethod;
  paidAmount?: number;
  changeAmount?: number;
  dueDate?: string;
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
  paymentMethod?: PaymentMethod;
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

export interface UpdateCompanyDto {
  name?: string;
  businessType?: BusinessType;
  phone?: string;
  address?: string;
}
