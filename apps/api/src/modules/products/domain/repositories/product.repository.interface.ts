import {
  InventoryMovementRecord,
  InventoryMovementType,
  ProductAlertSummary,
  UpdateProductDto,
} from '@ai-coo/shared-types';
import { Product } from '../entities/product.entity';

export interface ProductQueryOptions {
  limit?: number;
  cursor?: string;
  search?: string;
  category?: string;
}

export interface PaginatedProductsResult {
  items: Product[];
  nextCursor: string | null;
  total: number;
}

export interface IProductRepository {
  save(product: Product): Promise<void>;
  findById(id: string): Promise<Product | null>;
  findAll(): Promise<Product[]>;
  findPaginated?(options: ProductQueryOptions): Promise<PaginatedProductsResult>;
  updateDetailsAtomic?(id: string, dto: UpdateProductDto): Promise<Product | null>;
  restockAtomic?(
    id: string,
    quantity: number,
    options?: { unitCost?: number; notes?: string; actorUserId?: string },
  ): Promise<Product | null>;
  adjustStockAtomic?(
    id: string,
    newQuantity: number,
    type: InventoryMovementType.ADJUSTMENT | InventoryMovementType.STOCK_OPNAME,
    notes: string,
    actorUserId?: string,
  ): Promise<Product | null>;
  getMovements?(productId: string, limit?: number): Promise<InventoryMovementRecord[]>;
  getAlertSummary?(): Promise<ProductAlertSummary>;
  delete(id: string): Promise<void>;
}

export const PRODUCT_REPOSITORY = Symbol('PRODUCT_REPOSITORY');
