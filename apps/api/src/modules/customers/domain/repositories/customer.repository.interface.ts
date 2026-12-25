import { UpdateCustomerDto } from '@ai-coo/shared-types';
import { Customer } from '../entities/customer.entity';

export interface CustomerQueryOptions {
  limit?: number;
  cursor?: string;
  search?: string;
  hasKasbon?: boolean;
}

export interface PaginatedCustomersResult {
  items: Customer[];
  nextCursor: string | null;
  total: number;
}

export interface ICustomerRepository {
  save(customer: Customer): Promise<void>;
  findById(id: string): Promise<Customer | null>;
  findAll(): Promise<Customer[]>;
  findPaginated?(options: CustomerQueryOptions): Promise<PaginatedCustomersResult>;
  updateDetailsAtomic?(id: string, dto: UpdateCustomerDto): Promise<Customer | null>;
  delete(id: string): Promise<void>;
}

export const CUSTOMER_REPOSITORY = Symbol('CUSTOMER_REPOSITORY');
