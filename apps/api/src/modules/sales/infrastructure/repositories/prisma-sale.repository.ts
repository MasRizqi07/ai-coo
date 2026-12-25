import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../common/prisma/prisma.service';
import { Prisma } from '@ai-coo/database';
import {
  ISaleRepository,
  PaginatedSalesResult,
  SaleQueryOptions,
} from '../../domain/repositories/sale.repository.interface';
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
    cashier: { select: { name: true } };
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

  private async runTx<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    if (typeof this.prisma.withTenantTransaction === 'function') {
      return this.prisma.withTenantTransaction(this.companyId, fn);
    }
    return this.prisma.$transaction(fn);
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
        cashierId: record.cashierId ?? null,
        cashierName: record.cashier?.name ?? null,
        receiptNumber: record.receiptNumber ?? null,
        subtotalAmount:
          record.subtotalAmount !== null && record.subtotalAmount !== undefined
            ? Number(record.subtotalAmount)
            : Number(record.amount),
        discountAmount: Number(record.discountAmount ?? 0),
        taxAmount: Number(record.taxAmount ?? 0),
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
          shiftId: kp.shiftId ?? null,
          amount: Number(kp.amount),
          paymentMethod: kp.paymentMethod as unknown as PaymentMethod,
          notes: kp.notes,
          paidAt: kp.paidAt,
          voidedAt: kp.voidedAt ?? null,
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

    const actorUserId = sale.cashierId ?? TenantContext.getUserId() ?? null;

    await this.runTx(async (tx) => {
      let subtotalAmount = 0;
      let totalCost = 0;
      const saleItemsToCreate: Array<{
        productId: string;
        quantity: number;
        priceAtSale: number;
        costAtSale: number | null;
        stockBefore: number;
      }> = [];

      // Sort by productId to avoid lock-order deadlocks on concurrent checkouts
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

        const priceAtSale = Number(product.price);
        const costAtSale = product.costPrice !== null ? Number(product.costPrice) : null;
        subtotalAmount += priceAtSale * item.quantity;
        if (costAtSale !== null) {
          totalCost += costAtSale * item.quantity;
        }

        saleItemsToCreate.push({
          productId: product.id,
          quantity: item.quantity,
          priceAtSale,
          costAtSale,
          stockBefore: product.stockQuantity,
        });
      }

      const discountAmount = Math.max(0, Number(sale.discountAmount || 0));
      if (discountAmount > subtotalAmount) {
        throw new BadRequestException('Nominal diskon tidak boleh melebihi subtotal transaksi.');
      }

      let taxRatePct = 0;
      if (tx.company?.findUnique) {
        const company = await tx.company.findUnique({
          where: { id: this.companyId },
          select: { taxRatePct: true },
        });
        taxRatePct = Number(company?.taxRatePct || 0);
      }

      const discountedBase = Math.max(0, subtotalAmount - discountAmount);
      const taxAmount = taxRatePct > 0 ? Math.round((discountedBase * taxRatePct) / 100) : 0;
      const totalAmount = discountedBase + taxAmount;

      const isKasbon = sale.paymentMethod === PaymentMethod.KASBON;

      // Server-authoritative payment and change calculation
      let resolvedPaidAmount = 0;
      let resolvedChangeAmount = 0;
      if (!isKasbon) {
        resolvedPaidAmount =
          sale.paidAmount !== undefined && sale.paidAmount !== null ? sale.paidAmount : totalAmount;
        if (resolvedPaidAmount < totalAmount) {
          throw new BadRequestException(
            `Nominal pembayaran (Rp ${resolvedPaidAmount.toLocaleString('id-ID')}) kurang dari total tagihan (Rp ${totalAmount.toLocaleString('id-ID')}).`,
          );
        }
        resolvedChangeAmount =
          sale.paymentMethod === PaymentMethod.CASH ? resolvedPaidAmount - totalAmount : 0;
      }

      const resolvedPaymentStatus = isKasbon ? 'UNPAID' : 'PAID';

      let activeShiftId = sale.shiftId ?? null;
      if (!activeShiftId && tx.cashierShift?.findFirst) {
        const cashierShift = actorUserId
          ? await tx.cashierShift.findFirst({
              where: { companyId: this.companyId, userId: actorUserId, status: 'OPEN' },
              orderBy: { openedAt: 'desc' },
              select: { id: true },
            })
          : null;
        if (cashierShift) {
          activeShiftId = cashierShift.id;
        } else {
          const companyOpenShift = await tx.cashierShift.findFirst({
            where: { companyId: this.companyId, status: 'OPEN' },
            orderBy: { openedAt: 'desc' },
            select: { id: true },
          });
          activeShiftId = companyOpenShift?.id ?? null;
        }
      }

      const businessDateWib = toWibDateString(sale.date);
      const compactDate = businessDateWib.replace(/-/g, '');
      const receiptNumber = `INV-${compactDate}-${sale.id.slice(0, 6).toUpperCase()}`;

      await tx.sale.create({
        data: {
          id: sale.id,
          companyId: this.companyId,
          customerId: sale.customerId,
          shiftId: activeShiftId,
          cashierId: actorUserId,
          receiptNumber,
          subtotalAmount,
          discountAmount,
          taxAmount,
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

      if (tx.inventoryMovement?.createMany) {
        await tx.inventoryMovement.createMany({
          data: saleItemsToCreate.map((sit) => ({
            companyId: this.companyId,
            productId: sit.productId,
            type: 'SALE',
            quantityDelta: -sit.quantity,
            stockBefore: sit.stockBefore,
            stockAfter: sit.stockBefore - sit.quantity,
            unitCost: sit.costAtSale,
            referenceId: sale.id,
            notes: `Penjualan ${receiptNumber}`,
            actorUserId,
          })),
        });
      }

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

      if (tx.dailyCashflowSummary?.upsert) {
        const cashIn = sale.paymentMethod === PaymentMethod.CASH ? totalAmount : 0;
        const qrisIn = sale.paymentMethod === PaymentMethod.QRIS ? totalAmount : 0;
        const transferIn = sale.paymentMethod === PaymentMethod.TRANSFER ? totalAmount : 0;
        const realizedIn = cashIn + qrisIn + transferIn;
        const profitDelta = totalAmount - totalCost;

        await tx.dailyCashflowSummary.upsert({
          where: {
            companyId_businessDateWib: {
              companyId: this.companyId,
              businessDateWib,
            },
          },
          create: {
            companyId: this.companyId,
            businessDateWib,
            cashIn,
            qrisIn,
            transferIn,
            kasbonIssued: isKasbon ? totalAmount : 0,
            netCashflow: realizedIn,
            netProfitEstimate: profitDelta,
          },
          update: {
            cashIn: cashIn > 0 ? { increment: cashIn } : undefined,
            qrisIn: qrisIn > 0 ? { increment: qrisIn } : undefined,
            transferIn: transferIn > 0 ? { increment: transferIn } : undefined,
            kasbonIssued: isKasbon ? { increment: totalAmount } : undefined,
            netCashflow: realizedIn > 0 ? { increment: realizedIn } : undefined,
            netProfitEstimate: { increment: profitDelta },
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
    const actorUserId = TenantContext.getUserId() ?? null;

    await this.runTx(async (tx) => {
      const existing = await tx.sale.findFirst({
        where: { id, companyId: this.companyId },
        include: {
          items: true,
          kasbonPayments: {
            where: { voidedAt: null },
          },
        },
      });

      if (!existing) {
        throw new NotFoundException('Transaksi tidak ditemukan');
      }

      if (existing.status === 'VOIDED') {
        throw new BadRequestException('Transaksi sudah dibatalkan sebelumnya');
      }

      // Conditional status lock prevents concurrent double-void stock/ledger corruption
      const voidTime = new Date();
      if (tx.sale.updateMany) {
        const lockResult = await tx.sale.updateMany({
          where: { id: existing.id, companyId: this.companyId, status: 'COMPLETED' },
          data: {
            status: 'VOIDED',
            voidedAt: voidTime,
            voidReason: reason,
          },
        });
        if (lockResult.count === 0) {
          throw new BadRequestException('Transaksi sudah dibatalkan sebelumnya');
        }
      } else {
        await tx.sale.update({
          where: { id: existing.id },
          data: {
            status: 'VOIDED',
            voidedAt: voidTime,
            voidReason: reason,
          },
        });
      }

      let totalCost = 0;
      const businessDateWib = toWibDateString(existing.date);

      for (const item of existing.items) {
        const itemRevenue = Number(item.priceAtSale) * item.quantity;
        const itemCost = Number(item.costAtSale || 0) * item.quantity;
        totalCost += itemCost;

        if (item.productId) {
          const prodBefore = tx.product.findFirst
            ? await tx.product.findFirst({
                where: { id: item.productId, companyId: this.companyId },
                select: { stockQuantity: true },
              })
            : null;

          await tx.product.updateMany({
            where: { id: item.productId, companyId: this.companyId },
            data: { stockQuantity: { increment: item.quantity } },
          });

          if (tx.inventoryMovement?.create) {
            const beforeQty = prodBefore?.stockQuantity ?? 0;
            await tx.inventoryMovement.create({
              data: {
                companyId: this.companyId,
                productId: item.productId,
                type: 'VOID_RESTORE',
                quantityDelta: item.quantity,
                stockBefore: beforeQty,
                stockAfter: beforeQty + item.quantity,
                unitCost: item.costAtSale ? Number(item.costAtSale) : null,
                referenceId: existing.id,
                notes: `Pembatalan transaksi: ${reason}`,
                actorUserId,
              },
            });
          }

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

      // Mark prior kasbon payments voided and reverse each payment on its actual paidAt WIB date
      const priorPayments = existing.kasbonPayments || [];
      if (isKasbon && priorPayments.length > 0 && tx.kasbonPayment?.updateMany) {
        await tx.kasbonPayment.updateMany({
          where: { saleId: existing.id, companyId: this.companyId, voidedAt: null },
          data: { voidedAt: voidTime },
        });
      }

      for (const kp of priorPayments) {
        const kpAmt = Number(kp.amount || 0);
        const kpDateWib = toWibDateString(kp.paidAt);

        if (tx.dailySalesSummary?.updateMany) {
          await tx.dailySalesSummary.updateMany({
            where: { companyId: this.companyId, businessDateWib: kpDateWib },
            data: {
              netRevenue: { decrement: kpAmt },
              cashTotal: kp.paymentMethod === 'CASH' ? { decrement: kpAmt } : undefined,
              qrisTotal: kp.paymentMethod === 'QRIS' ? { decrement: kpAmt } : undefined,
              transferTotal: kp.paymentMethod === 'TRANSFER' ? { decrement: kpAmt } : undefined,
            },
          });
        }

        if (tx.dailyCashflowSummary?.updateMany) {
          await tx.dailyCashflowSummary.updateMany({
            where: { companyId: this.companyId, businessDateWib: kpDateWib },
            data: {
              cashIn: kp.paymentMethod === 'CASH' ? { decrement: kpAmt } : undefined,
              qrisIn: kp.paymentMethod === 'QRIS' ? { decrement: kpAmt } : undefined,
              transferIn: kp.paymentMethod === 'TRANSFER' ? { decrement: kpAmt } : undefined,
              kasbonCollected: { decrement: kpAmt },
              netCashflow: { decrement: kpAmt },
            },
          });
        }
      }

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

      if (tx.dailySalesSummary?.updateMany) {
        await tx.dailySalesSummary.updateMany({
          where: { companyId: this.companyId, businessDateWib },
          data: {
            grossRevenue: { decrement: saleAmount },
            netRevenue: isKasbon ? undefined : { decrement: saleAmount },
            grossCost: { decrement: totalCost },
            cashTotal: existing.paymentMethod === 'CASH' ? { decrement: saleAmount } : undefined,
            qrisTotal: existing.paymentMethod === 'QRIS' ? { decrement: saleAmount } : undefined,
            transferTotal:
              existing.paymentMethod === 'TRANSFER' ? { decrement: saleAmount } : undefined,
            kasbonTotal: isKasbon ? { decrement: saleAmount } : undefined,
            voidTotal: { increment: saleAmount },
            txCount: { decrement: 1 },
            voidCount: { increment: 1 },
          },
        });
      }

      if (tx.dailyCashflowSummary?.updateMany) {
        await tx.dailyCashflowSummary.updateMany({
          where: { companyId: this.companyId, businessDateWib },
          data: {
            cashIn: existing.paymentMethod === 'CASH' ? { decrement: saleAmount } : undefined,
            qrisIn: existing.paymentMethod === 'QRIS' ? { decrement: saleAmount } : undefined,
            transferIn:
              existing.paymentMethod === 'TRANSFER' ? { decrement: saleAmount } : undefined,
            kasbonIssued: isKasbon ? { decrement: saleAmount } : undefined,
            netCashflow: isKasbon ? undefined : { decrement: saleAmount },
            netProfitEstimate: { decrement: saleAmount - totalCost },
          },
        });
      }

      if (tx.auditLog?.create) {
        await tx.auditLog.create({
          data: {
            companyId: this.companyId,
            actorUserId,
            action: 'SALE_VOIDED',
            entityType: 'Sale',
            entityId: existing.id,
            metadata: { reason, amount: saleAmount, paymentMethod: existing.paymentMethod },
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
    if (paymentMethod === PaymentMethod.KASBON) {
      throw new BadRequestException('Pelunasan kasbon hanya menerima Tunai, QRIS, atau Transfer.');
    }

    const actorUserId = TenantContext.getUserId() ?? null;

    await this.runTx(async (tx) => {
      // Acquire row-level FOR UPDATE lock when running against real PostgreSQL
      let existing: {
        id: string;
        customerId: string | null;
        amount: Prisma.Decimal | number | string;
        paidAmount: Prisma.Decimal | number | string | null;
        paymentMethod: string;
        status: string;
        paymentStatus: string;
      } | null = null;

      if (typeof tx.$queryRaw === 'function') {
        const lockedRows = await tx.$queryRaw<
          Array<{
            id: string;
            customer_id: string | null;
            amount: Prisma.Decimal;
            paid_amount: Prisma.Decimal | null;
            payment_method: string;
            status: string;
            payment_status: string;
          }>
        >`
          SELECT id, customer_id, amount, paid_amount, payment_method, status, payment_status
          FROM sales
          WHERE id = ${saleId} AND company_id = ${this.companyId}
          FOR UPDATE
        `;
        const row = lockedRows[0];
        if (row) {
          existing = {
            id: row.id,
            customerId: row.customer_id,
            amount: row.amount,
            paidAmount: row.paid_amount,
            paymentMethod: row.payment_method,
            status: row.status,
            paymentStatus: row.payment_status,
          };
        }
      } else {
        existing = await tx.sale.findFirst({
          where: { id: saleId, companyId: this.companyId },
        });
      }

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
          `Nominal pelunasan melebihi sisa tagihan kasbon (Sisa: Rp ${remaining.toLocaleString('id-ID')})`,
        );
      }

      const newPaidAmount = alreadyPaid + amount;
      const newStatus = newPaidAmount >= totalAmount ? 'PAID' : 'PARTIAL';

      let activeShiftId: string | null = null;
      if (tx.cashierShift?.findFirst) {
        const shift = await tx.cashierShift.findFirst({
          where: {
            companyId: this.companyId,
            status: 'OPEN',
            ...(actorUserId ? { userId: actorUserId } : {}),
          },
          orderBy: { openedAt: 'desc' },
          select: { id: true },
        });
        activeShiftId = shift?.id ?? null;
      }

      await tx.kasbonPayment.create({
        data: {
          companyId: this.companyId,
          saleId: existing.id,
          shiftId: activeShiftId,
          recordedByUserId: actorUserId,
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

      if (tx.dailyCashflowSummary?.upsert) {
        await tx.dailyCashflowSummary.upsert({
          where: {
            companyId_businessDateWib: {
              companyId: this.companyId,
              businessDateWib: todayWib,
            },
          },
          create: {
            companyId: this.companyId,
            businessDateWib: todayWib,
            cashIn: paymentMethod === PaymentMethod.CASH ? amount : 0,
            qrisIn: paymentMethod === PaymentMethod.QRIS ? amount : 0,
            transferIn: paymentMethod === PaymentMethod.TRANSFER ? amount : 0,
            kasbonCollected: amount,
            netCashflow: amount,
          },
          update: {
            cashIn: paymentMethod === PaymentMethod.CASH ? { increment: amount } : undefined,
            qrisIn: paymentMethod === PaymentMethod.QRIS ? { increment: amount } : undefined,
            transferIn:
              paymentMethod === PaymentMethod.TRANSFER ? { increment: amount } : undefined,
            kasbonCollected: { increment: amount },
            netCashflow: { increment: amount },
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

  private readonly saleInclude = {
    items: {
      include: {
        product: {
          select: { name: true },
        },
      },
    },
    customer: true,
    cashier: { select: { name: true } },
    kasbonPayments: {
      orderBy: { paidAt: 'desc' as const },
    },
  };

  async findAll(): Promise<Sale[]> {
    return this.runTx(async (tx) => {
      const records = await tx.sale.findMany({
        where: { companyId: this.companyId },
        orderBy: { date: 'desc' },
        include: this.saleInclude,
      });
      return records.map((r) => this.mapToDomain(r));
    });
  }

  async findPaginated(options: SaleQueryOptions): Promise<PaginatedSalesResult> {
    const take = Math.max(1, Math.min(options.limit || 100, 500));
    const where: Prisma.SaleWhereInput = {
      companyId: this.companyId,
      ...(options.paymentMethod ? { paymentMethod: options.paymentMethod } : {}),
      ...(options.status ? { status: options.status } : {}),
      ...(options.dateFrom || options.dateTo
        ? {
            date: {
              ...(options.dateFrom ? { gte: options.dateFrom } : {}),
              ...(options.dateTo ? { lte: options.dateTo } : {}),
            },
          }
        : {}),
      ...(options.search
        ? {
            OR: [
              { receiptNumber: { contains: options.search, mode: 'insensitive' } },
              { id: { contains: options.search, mode: 'insensitive' } },
              { customer: { name: { contains: options.search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    return this.runTx(async (tx) => {
      const [records, total] = await Promise.all([
        tx.sale.findMany({
          where,
          orderBy: { date: 'desc' },
          take: take + 1,
          ...(options.cursor ? { cursor: { id: options.cursor }, skip: 1 } : {}),
          include: this.saleInclude,
        }),
        tx.sale.count({ where }),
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

  async findById(id: string): Promise<Sale | null> {
    if (typeof this.prisma.withTenantTransaction === 'function') {
      return this.prisma.withTenantTransaction(this.companyId, async (tx) => {
        const record = await tx.sale.findFirst({
          where: { id, companyId: this.companyId },
          include: this.saleInclude,
        });
        return record ? this.mapToDomain(record) : null;
      });
    }

    const record = await this.prisma.sale.findFirst({
      where: { id, companyId: this.companyId },
      include: this.saleInclude,
    });
    if (!record) return null;
    return this.mapToDomain(record);
  }
}
