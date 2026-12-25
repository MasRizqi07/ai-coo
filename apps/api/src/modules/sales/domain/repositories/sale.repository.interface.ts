import { PaymentMethod } from '@ai-coo/shared-types';
import { Sale } from '../entities/sale.entity';

export interface ISaleRepository {
  save(sale: Sale): Promise<void>;
  findAll(): Promise<Sale[]>;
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
