import { PaymentMethod, SaleStatus } from '@ai-coo/shared-types';
import { Sale } from '../entities/sale.entity';

export interface SaleQueryOptions {
  limit?: number;
  cursor?: string;
  search?: string;
  paymentMethod?: PaymentMethod;
  status?: SaleStatus;
  dateFrom?: Date;
  dateTo?: Date;
}

export interface PaginatedSalesResult {
  items: Sale[];
  nextCursor: string | null;
  total: number;
}

export interface ISaleRepository {
  save(sale: Sale): Promise<void>;
  findAll(): Promise<Sale[]>;
  findPaginated?(options: SaleQueryOptions): Promise<PaginatedSalesResult>;
  findById(id: string): Promise<Sale | null>;
  voidSale(id: string, reason: string): Promise<Sale>;
  settleKasbon(
    saleId: string,
    amount: number,
    paymentMethod: PaymentMethod,
    notes?: string,
  ): Promise<Sale>;
}

export const SALE_REPOSITORY = Symbol('SALE_REPOSITORY');
