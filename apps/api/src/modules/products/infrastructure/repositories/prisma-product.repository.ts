import { Injectable } from '@nestjs/common';
import { Prisma, Product as PrismaProduct } from '@ai-coo/database';
import {
  InventoryMovementRecord,
  InventoryMovementType,
  ProductAlertSummary,
  UpdateProductDto,
} from '@ai-coo/shared-types';
import { PrismaService } from '../../../../common/prisma/prisma.service';
import {
  IProductRepository,
  PaginatedProductsResult,
  ProductQueryOptions,
} from '../../domain/repositories/product.repository.interface';
import { Product } from '../../domain/entities/product.entity';
import { Money } from '../../../../common/domain/value-objects/money.vo';
import { TenantContext } from '../../../../common/context/tenant-context';

@Injectable()
export class PrismaProductRepository implements IProductRepository {
  constructor(private readonly prisma: PrismaService) {}

  private get companyId(): string {
    const companyId = TenantContext.getCompanyId();
    if (!companyId) {
      throw new Error('Tenant context missing from database query');
    }
    return companyId;
  }

  private async runTx<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    if (typeof this.prisma.withTenantTransaction === 'function') {
      return this.prisma.withTenantTransaction(this.companyId, fn);
    }
    return fn(this.prisma);
  }

  private mapToDomain = (record: PrismaProduct): Product => {
    return Product.create(
      {
        companyId: record.companyId,
        name: record.name,
        sku: record.sku ?? undefined,
        barcode: record.barcode ?? undefined,
        unit: record.unit || 'pcs',
        category: record.category,
        minStockLevel: record.minStockLevel,
        price: Money.create(Number(record.price)),
        costPrice: record.costPrice !== null ? Money.create(Number(record.costPrice)) : null,
        stockQuantity: record.stockQuantity,
        deletedAt: record.deletedAt,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
      },
      record.id,
    );
  };

  async save(product: Product): Promise<void> {
    if (product.companyId !== this.companyId) {
      throw new Error('Tenant mismatch in product save');
    }

    await this.runTx(async (tx) => {
      const existing = await tx.product.findFirst({
        where: { id: product.id, companyId: this.companyId },
        select: { id: true },
      });

      if (existing) {
        await tx.product.updateMany({
          where: { id: product.id, companyId: this.companyId },
          data: {
            name: product.name,
            sku: product.props.sku ?? null,
            barcode: product.props.barcode ?? null,
            unit: product.unit,
            category: product.props.category,
            minStockLevel: product.props.minStockLevel,
            price: product.price.amount,
            costPrice: product.costPrice ? product.costPrice.amount : null,
            stockQuantity: product.stockQuantity,
            deletedAt: product.deletedAt,
            updatedAt: new Date(),
          },
        });
      } else {
        await tx.product.create({
          data: {
            id: product.id,
            companyId: product.companyId,
            name: product.name,
            sku: product.props.sku ?? null,
            barcode: product.props.barcode ?? null,
            unit: product.unit,
            category: product.props.category,
            minStockLevel: product.props.minStockLevel,
            price: product.price.amount,
            costPrice: product.costPrice ? product.costPrice.amount : null,
            stockQuantity: product.stockQuantity,
            deletedAt: product.deletedAt,
            createdAt: product.props.createdAt,
            updatedAt: product.props.updatedAt,
          },
        });

        if (product.stockQuantity > 0 && tx.inventoryMovement?.create) {
          await tx.inventoryMovement.create({
            data: {
              companyId: this.companyId,
              productId: product.id,
              type: 'RESTOCK',
              quantityDelta: product.stockQuantity,
              stockBefore: 0,
              stockAfter: product.stockQuantity,
              unitCost: product.costPrice ? product.costPrice.amount : null,
              notes: 'Stok awal produk',
              actorUserId: TenantContext.getUserId() ?? null,
            },
          });
        }
      }
    });
  }

  async updateDetailsAtomic(id: string, dto: UpdateProductDto): Promise<Product | null> {
    return this.runTx(async (tx) => {
      const existing = await tx.product.findFirst({
        where: { id, companyId: this.companyId, deletedAt: null },
      });
      if (!existing) return null;

      // Never touch stockQuantity during metadata edit to prevent POS lost-update races
      const updated = await tx.product.update({
        where: { id: existing.id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.sku !== undefined ? { sku: dto.sku.trim() || null } : {}),
          ...(dto.barcode !== undefined ? { barcode: dto.barcode.trim() || null } : {}),
          ...(dto.unit !== undefined ? { unit: dto.unit.trim() || 'pcs' } : {}),
          ...(dto.category !== undefined ? { category: dto.category.trim() || 'Umum' } : {}),
          ...(dto.price !== undefined ? { price: dto.price } : {}),
          ...(dto.costPrice !== undefined ? { costPrice: dto.costPrice } : {}),
          ...(dto.minStockLevel !== undefined
            ? { minStockLevel: Math.max(1, dto.minStockLevel) }
            : {}),
        },
      });

      return this.mapToDomain(updated);
    });
  }

  async restockAtomic(
    id: string,
    quantity: number,
    options?: { unitCost?: number; notes?: string; actorUserId?: string },
  ): Promise<Product | null> {
    return this.runTx(async (tx) => {
      const existing = await tx.product.findFirst({
        where: { id, companyId: this.companyId, deletedAt: null },
      });
      if (!existing) return null;

      const updated = await tx.product.update({
        where: { id: existing.id },
        data: {
          stockQuantity: { increment: quantity },
          ...(options?.unitCost !== undefined ? { costPrice: options.unitCost } : {}),
        },
      });

      if (tx.inventoryMovement?.create) {
        await tx.inventoryMovement.create({
          data: {
            companyId: this.companyId,
            productId: existing.id,
            type: 'RESTOCK',
            quantityDelta: quantity,
            stockBefore: updated.stockQuantity - quantity,
            stockAfter: updated.stockQuantity,
            unitCost: options?.unitCost ?? (existing.costPrice ? Number(existing.costPrice) : null),
            notes: options?.notes || 'Penambahan stok (restock)',
            actorUserId: options?.actorUserId ?? TenantContext.getUserId() ?? null,
          },
        });
      }

      return this.mapToDomain(updated);
    });
  }

  async adjustStockAtomic(
    id: string,
    newQuantity: number,
    type: InventoryMovementType.ADJUSTMENT | InventoryMovementType.STOCK_OPNAME,
    notes: string,
    actorUserId?: string,
  ): Promise<Product | null> {
    return this.runTx(async (tx) => {
      const rows = await tx.$queryRaw<Array<{ id: string; stock_quantity: number }>>`
        SELECT id, stock_quantity FROM products
        WHERE id = ${id} AND company_id = ${this.companyId} AND deleted_at IS NULL
        FOR UPDATE
      `;
      const locked = rows[0];
      if (!locked) return null;

      const stockBefore = locked.stock_quantity;
      const delta = newQuantity - stockBefore;

      const updated = await tx.product.update({
        where: { id: locked.id },
        data: { stockQuantity: newQuantity },
      });

      if (tx.inventoryMovement?.create) {
        await tx.inventoryMovement.create({
          data: {
            companyId: this.companyId,
            productId: locked.id,
            type,
            quantityDelta: delta,
            stockBefore,
            stockAfter: newQuantity,
            notes,
            actorUserId: actorUserId ?? TenantContext.getUserId() ?? null,
          },
        });
      }

      return this.mapToDomain(updated);
    });
  }

  async getMovements(productId: string, limit = 50): Promise<InventoryMovementRecord[]> {
    return this.runTx(async (tx) => {
      const records = await tx.inventoryMovement.findMany({
        where: { companyId: this.companyId, productId },
        orderBy: { createdAt: 'desc' },
        take: Math.max(1, Math.min(limit, 100)),
        include: {
          actor: { select: { name: true } },
        },
      });

      return records.map((m) => ({
        id: m.id,
        productId: m.productId,
        type: m.type as unknown as InventoryMovementType,
        quantityDelta: m.quantityDelta,
        stockBefore: m.stockBefore,
        stockAfter: m.stockAfter,
        unitCost: m.unitCost !== null ? Number(m.unitCost) : null,
        referenceId: m.referenceId,
        notes: m.notes,
        actorName: m.actor?.name ?? null,
        createdAt: m.createdAt,
      }));
    });
  }

  async getAlertSummary(): Promise<ProductAlertSummary> {
    return this.runTx(async (tx) => {
      const products = await tx.product.findMany({
        where: { companyId: this.companyId, deletedAt: null },
        select: { stockQuantity: true, minStockLevel: true },
      });

      let criticalCount = 0;
      let lowStockCount = 0;
      for (const p of products) {
        const minLevel = p.minStockLevel || 10;
        if (p.stockQuantity <= 5) criticalCount++;
        if (p.stockQuantity <= minLevel) lowStockCount++;
      }

      return {
        criticalCount,
        lowStockCount,
        totalActiveProducts: products.length,
      };
    });
  }

  async findById(id: string): Promise<Product | null> {
    return this.runTx(async (tx) => {
      const record = await tx.product.findFirst({
        where: { id, companyId: this.companyId, deletedAt: null },
      });
      if (!record) return null;
      return this.mapToDomain(record);
    });
  }

  async findAll(): Promise<Product[]> {
    return this.runTx(async (tx) => {
      const records = await tx.product.findMany({
        where: { companyId: this.companyId, deletedAt: null },
        orderBy: { createdAt: 'desc' },
      });
      return records.map((record) => this.mapToDomain(record));
    });
  }

  async findPaginated(options: ProductQueryOptions): Promise<PaginatedProductsResult> {
    const take = Math.max(1, Math.min(options.limit || 100, 500));
    const where: Prisma.ProductWhereInput = {
      companyId: this.companyId,
      deletedAt: null,
      ...(options.category && options.category !== 'Semua' ? { category: options.category } : {}),
      ...(options.search
        ? {
            OR: [
              { name: { contains: options.search, mode: 'insensitive' } },
              { sku: { contains: options.search, mode: 'insensitive' } },
              { barcode: { contains: options.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    return this.runTx(async (tx) => {
      const [records, total] = await Promise.all([
        tx.product.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          take: take + 1,
          ...(options.cursor ? { cursor: { id: options.cursor }, skip: 1 } : {}),
        }),
        tx.product.count({ where }),
      ]);

      const hasMore = records.length > take;
      const sliced = hasMore ? records.slice(0, take) : records;
      const nextCursor = hasMore ? (sliced[sliced.length - 1]?.id ?? null) : null;

      return {
        items: sliced.map((r) => this.mapToDomain(r)),
        nextCursor,
        total,
      };
    });
  }

  async delete(id: string): Promise<void> {
    await this.runTx(async (tx) => {
      await tx.product.updateMany({
        where: { id, companyId: this.companyId },
        data: { deletedAt: new Date() },
      });
    });
  }
}
