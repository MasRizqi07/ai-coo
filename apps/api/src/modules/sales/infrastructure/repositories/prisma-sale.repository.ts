import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../common/prisma/prisma.service';
import { Prisma } from '@ai-coo/database';
import { ISaleRepository } from '../../domain/repositories/sale.repository.interface';
import { Sale } from '../../domain/entities/sale.entity';
import { SaleItem } from '../../domain/entities/sale-item.entity';
import { PaymentMethod, PaymentStatus, SaleStatus } from '@ai-coo/shared-types';
import { TenantContext } from '../../../../common/context/tenant-context';
import { toWibDateString } from '../../../../common/utils/wib-date.util';

type PrismaSaleWithRelations = Prisma.SaleGetPayload<{
  include: {
    items: {
      include: {
        product: {
          select: { name: true };
        };
      };
    };
    customer: true;
    kasbonPayments: true;
  };
}>;

@Injectable()
export class PrismaSaleRepository implements ISaleRepository {
  constructor(private readonly prisma: PrismaService) {}

  private get companyId(): string {
    const companyId = TenantContext.getCompanyId();
    if (!companyId) {
      throw new Error('Tenant context missing from database query');
    }
    return companyId;
  }

  private mapToDomain = (record: PrismaSaleWithRelations): Sale => {
    const items = (record.items || []).map((item) =>
      SaleItem.create(
        {
          productId: item.productId,
          quantity: item.quantity,
          priceAtSale: Number(item.priceAtSale),
          costAtSale: item.costAtSale !== null ? Number(item.costAtSale) : null,
          productName: item.product?.name ?? null,
        },
        item.id,
      ),
    );

    return Sale.create(
      {
        companyId: record.companyId,
        customerId: record.customerId,
        shiftId: record.shiftId,
        amount: Number(record.amount),
        paymentMethod: record.paymentMethod as unknown as PaymentMethod,
        status: record.status as unknown as SaleStatus,
        paymentStatus: record.paymentStatus as unknown as PaymentStatus,
        paidAmount: record.paidAmount !== null ? Number(record.paidAmount) : null,
        changeAmount: record.changeAmount !== null ? Number(record.changeAmount) : null,
        dueDate: record.dueDate,
        voidedAt: record.voidedAt,
        voidReason: record.voidReason,
        notes: record.notes,
        items,
        date: record.date,
        createdAt: record.createdAt,
        customer: record.customer
          ? { id: record.customer.id, name: record.customer.name, phone: record.customer.phone }
          : null,
        kasbonPayments: (record.kasbonPayments || []).map((kp) => ({
          id: kp.id,
          saleId: kp.saleId,
          amount: Number(kp.amount),
          paymentMethod: kp.paymentMethod as unknown as PaymentMethod,
          notes: kp.notes,
          paidAt: kp.paidAt,
        })),
      },
      record.id,
    );
  };

  async save(sale: Sale): Promise<void> {
    if (sale.companyId !== this.companyId) {
      throw new Error('Tenant mismatch in sale save');
    }

    if (sale.paymentMethod === PaymentMethod.KASBON && !sale.customerId) {
      throw new BadRequestException('Transaksi Kasbon wajib memilih pelanggan terdaftar');
    }

    await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      let totalAmount = 0;
      let totalCost = 0;
      const saleItemsToCreate: Array<{
        productId: string;
        quantity: number;
        priceAtSale: number;
        costAtSale: number | null;
      }> = [];

      // Sort items by productId to prevent deadlocks under concurrent POS checkouts
      const sortedItems = [...sale.items].sort((a, b) =>
        (a.productId || '').localeCompare(b.productId || ''),
      );

      for (const item of sortedItems) {
        const product = await tx.product.findFirst({
          where: { id: item.productId || undefined, companyId: this.companyId, deletedAt: null },
        });

        if (!product) {
          throw new BadRequestException(
            `Produk ${item.productId} tidak ditemukan atau tidak aktif`,
          );
        }

        // Atomic conditional stock deduction prevents TOCTOU race conditions
        const stockUpdate = await tx.product.updateMany({
          where: {
            id: product.id,
            companyId: this.companyId,
            deletedAt: null,
            stockQuantity: { gte: item.quantity },
          },
          data: { stockQuantity: { decrement: item.quantity } },
        });

        if (stockUpdate.count === 0) {
          throw new BadRequestException(
            `Stok ${product.name} tidak mencukupi. Diminta: ${item.quantity}, Tersedia: ${product.stockQuantity}`,
          );
        }

        const priceAtSale = item.priceAtSale || Number(product.price);
        const costAtSale = product.costPrice !== null ? Number(product.costPrice) : null;
        totalAmount += priceAtSale * item.quantity;
        if (costAtSale !== null) {
          totalCost += costAtSale * item.quantity;
        }

        saleItemsToCreate.push({
          productId: product.id,
          quantity: item.quantity,
          priceAtSale,
          costAtSale,
        });
      }

      const isKasbon = sale.paymentMethod === PaymentMethod.KASBON;
      const resolvedPaidAmount = isKasbon ? 0 : (sale.paidAmount ?? totalAmount);
      const resolvedChangeAmount = isKasbon
        ? 0
        : (sale.changeAmount ?? Math.max(resolvedPaidAmount - totalAmount, 0));
      const resolvedPaymentStatus = isKasbon ? 'UNPAID' : 'PAID';

      // Attach to active cashier shift if available
      let activeShiftId = sale.shiftId ?? null;
      if (!activeShiftId && tx.cashierShift?.findFirst) {
        const openShift = await tx.cashierShift.findFirst({
          where: { companyId: this.companyId, status: 'OPEN' },
          orderBy: { openedAt: 'desc' },
          select: { id: true },
        });
        activeShiftId = openShift?.id ?? null;
      }

      await tx.sale.create({
        data: {
          id: sale.id,
          companyId: this.companyId,
          customerId: sale.customerId,
          shiftId: activeShiftId,
          amount: totalAmount,
          paymentMethod: sale.paymentMethod,
          status: 'COMPLETED',
          paymentStatus: resolvedPaymentStatus,
          paidAmount: resolvedPaidAmount,
          changeAmount: resolvedChangeAmount,
          dueDate: sale.dueDate ?? null,
          notes: sale.notes,
          date: sale.date,
          createdAt: sale.props.createdAt,
          items: {
            create: saleItemsToCreate.map((sit) => ({
              productId: sit.productId,
              quantity: sit.quantity,
              priceAtSale: sit.priceAtSale,
              costAtSale: sit.costAtSale,
            })),
          },
        },
      });

      if (sale.customerId) {
        const customer = await tx.customer.findFirst({
          where: { id: sale.customerId, companyId: this.companyId, deletedAt: null },
        });
        if (!customer) {
          throw new BadRequestException(`Pelanggan ${sale.customerId} tidak ditemukan`);
        }

        await tx.customer.update({
          where: { id: sale.customerId },
          data: isKasbon
            ? {
                kasbonBalance: { increment: totalAmount },
                lastPurchaseAt: new Date(),
              }
            : {
                totalSpent: { increment: totalAmount },
                lastPurchaseAt: new Date(),
              },
        });
      }

      // Inline CQRS Read Model Projections (DailySalesSummary & ProductVelocityDaily in WIB)
      const businessDateWib = toWibDateString(sale.date);
      if (tx.dailySalesSummary?.upsert) {
        await tx.dailySalesSummary.upsert({
          where: {
            companyId_businessDateWib: {
              companyId: this.companyId,
              businessDateWib,
            },
          },
          create: {
            companyId: this.companyId,
            businessDateWib,
            grossRevenue: totalAmount,
            netRevenue: isKasbon ? 0 : totalAmount,
            grossCost: totalCost,
            cashTotal: sale.paymentMethod === PaymentMethod.CASH ? totalAmount : 0,
            qrisTotal: sale.paymentMethod === PaymentMethod.QRIS ? totalAmount : 0,
            transferTotal: sale.paymentMethod === PaymentMethod.TRANSFER ? totalAmount : 0,
            kasbonTotal: isKasbon ? totalAmount : 0,
            txCount: 1,
          },
          update: {
            grossRevenue: { increment: totalAmount },
            netRevenue: isKasbon ? undefined : { increment: totalAmount },
            grossCost: { increment: totalCost },
            cashTotal:
              sale.paymentMethod === PaymentMethod.CASH ? { increment: totalAmount } : undefined,
            qrisTotal:
              sale.paymentMethod === PaymentMethod.QRIS ? { increment: totalAmount } : undefined,
            transferTotal:
              sale.paymentMethod === PaymentMethod.TRANSFER
                ? { increment: totalAmount }
                : undefined,
            kasbonTotal: isKasbon ? { increment: totalAmount } : undefined,
            txCount: { increment: 1 },
          },
        });
      }

      if (tx.productVelocityDaily?.upsert) {
        for (const sit of saleItemsToCreate) {
          const itemRevenue = sit.priceAtSale * sit.quantity;
          const itemCost = (sit.costAtSale ?? 0) * sit.quantity;
          await tx.productVelocityDaily.upsert({
            where: {
              companyId_productId_businessDateWib: {
                companyId: this.companyId,
                productId: sit.productId,
                businessDateWib,
              },
            },
            create: {
              companyId: this.companyId,
              productId: sit.productId,
              businessDateWib,
              unitsSold: sit.quantity,
              revenue: itemRevenue,
              costTotal: itemCost,
            },
            update: {
              unitsSold: { increment: sit.quantity },
              revenue: { increment: itemRevenue },
              costTotal: { increment: itemCost },
            },
          });
        }
      }
    });
  }

  async voidSale(id: string, reason: string): Promise<Sale> {
    await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const existing = await tx.sale.findFirst({
        where: { id, companyId: this.companyId },
        include: { items: true },
      });

      if (!existing) {
        throw new NotFoundException('Transaksi tidak ditemukan');
      }

      if (existing.status === 'VOIDED') {
        throw new BadRequestException('Transaksi sudah dibatalkan sebelumnya');
      }

      await tx.sale.update({
        where: { id: existing.id },
        data: {
          status: 'VOIDED',
          voidedAt: new Date(),
          voidReason: reason,
        },
      });

      // Restore product stock atomically
      let totalCost = 0;
      const businessDateWib = toWibDateString(existing.date);

      for (const item of existing.items) {
        const itemRevenue = Number(item.priceAtSale) * item.quantity;
        const itemCost = Number(item.costAtSale || 0) * item.quantity;
        totalCost += itemCost;

        if (item.productId) {
          await tx.product.updateMany({
            where: { id: item.productId, companyId: this.companyId },
            data: { stockQuantity: { increment: item.quantity } },
          });

          if (tx.productVelocityDaily?.updateMany) {
            await tx.productVelocityDaily.updateMany({
              where: {
                companyId: this.companyId,
                productId: item.productId,
                businessDateWib,
              },
              data: {
                unitsSold: { decrement: item.quantity },
                revenue: { decrement: itemRevenue },
                costTotal: { decrement: itemCost },
              },
            });
          }
        }
      }

      const saleAmount = Number(existing.amount);
      const paidAmount = Number(existing.paidAmount || 0);
      const isKasbon = existing.paymentMethod === 'KASBON';
      const unpaidRemainder = Math.max(saleAmount - paidAmount, 0);

      // Reverse customer balance / totalSpent
      if (existing.customerId) {
        await tx.customer.updateMany({
          where: { id: existing.customerId, companyId: this.companyId },
          data: isKasbon
            ? {
                kasbonBalance: { decrement: unpaidRemainder },
                totalSpent: { decrement: paidAmount },
              }
            : {
                totalSpent: { decrement: saleAmount },
              },
        });
      }

      // Update DailySalesSummary projection
      if (tx.dailySalesSummary?.updateMany) {
        await tx.dailySalesSummary.updateMany({
          where: { companyId: this.companyId, businessDateWib },
          data: {
            grossRevenue: { decrement: saleAmount },
            netRevenue: { decrement: isKasbon ? paidAmount : saleAmount },
            grossCost: { decrement: totalCost },
            cashTotal: existing.paymentMethod === 'CASH' ? { decrement: saleAmount } : undefined,
            qrisTotal: existing.paymentMethod === 'QRIS' ? { decrement: saleAmount } : undefined,
            transferTotal:
              existing.paymentMethod === 'TRANSFER' ? { decrement: saleAmount } : undefined,
            kasbonTotal: isKasbon ? { decrement: unpaidRemainder } : undefined,
            voidTotal: { increment: saleAmount },
            txCount: { decrement: 1 },
            voidCount: { increment: 1 },
          },
        });
      }
    });

    const updated = await this.findById(id);
    if (!updated) {
      throw new NotFoundException('Transaksi tidak ditemukan setelah pembatalan');
    }
    return updated;
  }

  async settleKasbon(
    saleId: string,
    amount: number,
    paymentMethod: PaymentMethod,
    notes?: string,
  ): Promise<Sale> {
    await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const existing = await tx.sale.findFirst({
        where: { id: saleId, companyId: this.companyId },
      });

      if (!existing) {
        throw new NotFoundException('Transaksi kasbon tidak ditemukan');
      }
      if (existing.status === 'VOIDED') {
        throw new BadRequestException('Tidak dapat melunasi transaksi yang sudah dibatalkan');
      }
      if (existing.paymentMethod !== 'KASBON') {
        throw new BadRequestException('Transaksi ini bukan transaksi Kasbon');
      }
      if (existing.paymentStatus === 'PAID') {
        throw new BadRequestException('Kasbon ini sudah lunas');
      }

      const totalAmount = Number(existing.amount);
      const alreadyPaid = Number(existing.paidAmount || 0);
      const remaining = Math.max(totalAmount - alreadyPaid, 0);

      if (amount > remaining) {
        throw new BadRequestException(
          `Nominal pelunasan melebihi sisa tagihan kasbon (Sisa: Rp ${remaining})`,
        );
      }

      const newPaidAmount = alreadyPaid + amount;
      const newStatus = newPaidAmount >= totalAmount ? 'PAID' : 'PARTIAL';

      await tx.kasbonPayment.create({
        data: {
          companyId: this.companyId,
          saleId: existing.id,
          amount,
          paymentMethod,
          notes,
        },
      });

      await tx.sale.update({
        where: { id: existing.id },
        data: {
          paidAmount: newPaidAmount,
          paymentStatus: newStatus,
        },
      });

      if (existing.customerId) {
        await tx.customer.updateMany({
          where: { id: existing.customerId, companyId: this.companyId },
          data: {
            kasbonBalance: { decrement: amount },
            totalSpent: { increment: amount },
          },
        });
      }

      const todayWib = toWibDateString(new Date());
      if (tx.dailySalesSummary?.upsert) {
        await tx.dailySalesSummary.upsert({
          where: {
            companyId_businessDateWib: {
              companyId: this.companyId,
              businessDateWib: todayWib,
            },
          },
          create: {
            companyId: this.companyId,
            businessDateWib: todayWib,
            netRevenue: amount,
            cashTotal: paymentMethod === PaymentMethod.CASH ? amount : 0,
            qrisTotal: paymentMethod === PaymentMethod.QRIS ? amount : 0,
            transferTotal: paymentMethod === PaymentMethod.TRANSFER ? amount : 0,
          },
          update: {
            netRevenue: { increment: amount },
            cashTotal: paymentMethod === PaymentMethod.CASH ? { increment: amount } : undefined,
            qrisTotal: paymentMethod === PaymentMethod.QRIS ? { increment: amount } : undefined,
            transferTotal:
              paymentMethod === PaymentMethod.TRANSFER ? { increment: amount } : undefined,
          },
        });
      }
    });

    const updated = await this.findById(saleId);
    if (!updated) {
      throw new NotFoundException('Transaksi tidak ditemukan setelah pelunasan');
    }
    return updated;
  }

  async findAll(): Promise<Sale[]> {
    const records = await this.prisma.sale.findMany({
      where: { companyId: this.companyId },
      orderBy: { date: 'desc' },
      include: {
        items: {
          include: {
            product: {
              select: { name: true },
            },
          },
        },
        customer: true,
        kasbonPayments: {
          orderBy: { paidAt: 'desc' },
        },
      },
    });
    return records.map((r) => this.mapToDomain(r));
  }

  async findById(id: string): Promise<Sale | null> {
    const record = await this.prisma.sale.findFirst({
      where: { id, companyId: this.companyId },
      include: {
        items: {
          include: {
            product: {
              select: { name: true },
            },
          },
        },
        customer: true,
        kasbonPayments: {
          orderBy: { paidAt: 'desc' },
        },
      },
    });
    if (!record) return null;
    return this.mapToDomain(record);
  }
}
