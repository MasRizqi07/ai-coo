import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@ai-coo/database';
import { PrismaService } from '../../common/prisma/prisma.service';
import { CashierShift, CloseShiftDto, OpenShiftDto, Role, ShiftStatus } from '@ai-coo/shared-types';

interface ShiftTotals {
  cashSales: number;
  cashSalesCount: number;
  kasbonCashCollected: number;
  qrisTotal: number;
  transferTotal: number;
  kasbonTotal: number;
  cashExpenseTotal: number;
  voidTotal: number;
}

@Injectable()
export class ShiftsService {
  constructor(private readonly prisma: PrismaService) {}

  private async runTx<T>(
    companyId: string,
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    if (typeof this.prisma.withTenantTransaction === 'function') {
      return this.prisma.withTenantTransaction(companyId, fn);
    }
    return fn(this.prisma);
  }

  private async computeShiftTotals(
    tx: Prisma.TransactionClient,
    companyId: string,
    shiftId: string,
    openedAt: Date,
  ): Promise<ShiftTotals> {
    const shiftSaleFilter = {
      companyId,
      OR: [{ shiftId }, { shiftId: null, date: { gte: openedAt } }],
    };

    const [
      cashSalesAgg,
      qrisSalesAgg,
      transferSalesAgg,
      kasbonSalesAgg,
      voidSalesAgg,
      kasbonCashAgg,
      cashExpenseAgg,
    ] = await Promise.all([
      tx.sale.aggregate({
        where: { ...shiftSaleFilter, status: 'COMPLETED', paymentMethod: 'CASH' },
        _sum: { amount: true },
        _count: { id: true },
      }),
      tx.sale.aggregate({
        where: { ...shiftSaleFilter, status: 'COMPLETED', paymentMethod: 'QRIS' },
        _sum: { amount: true },
      }),
      tx.sale.aggregate({
        where: { ...shiftSaleFilter, status: 'COMPLETED', paymentMethod: 'TRANSFER' },
        _sum: { amount: true },
      }),
      tx.sale.aggregate({
        where: { ...shiftSaleFilter, status: 'COMPLETED', paymentMethod: 'KASBON' },
        _sum: { amount: true },
      }),
      tx.sale.aggregate({
        where: { ...shiftSaleFilter, status: 'VOIDED' },
        _sum: { amount: true },
      }),
      tx.kasbonPayment.aggregate({
        where: {
          companyId,
          paymentMethod: 'CASH',
          voidedAt: null,
          sale: { status: 'COMPLETED' },
          OR: [{ shiftId }, { shiftId: null, paidAt: { gte: openedAt } }],
        },
        _sum: { amount: true },
        _count: { id: true },
      }),
      tx.expense.aggregate({
        where: {
          companyId,
          deletedAt: null,
          paymentMethod: 'CASH',
          OR: [{ shiftId }, { shiftId: null, occurredAt: { gte: openedAt } }],
        },
        _sum: { amount: true },
      }),
    ]);

    return {
      cashSales: Number(cashSalesAgg._sum.amount || 0),
      cashSalesCount: (cashSalesAgg._count.id || 0) + (kasbonCashAgg._count.id || 0),
      kasbonCashCollected: Number(kasbonCashAgg._sum.amount || 0),
      qrisTotal: Number(qrisSalesAgg._sum.amount || 0),
      transferTotal: Number(transferSalesAgg._sum.amount || 0),
      kasbonTotal: Number(kasbonSalesAgg._sum.amount || 0),
      cashExpenseTotal: Number(cashExpenseAgg._sum.amount || 0),
      voidTotal: Number(voidSalesAgg._sum.amount || 0),
    };
  }

  async getCurrentShift(companyId: string, userId?: string): Promise<CashierShift | null> {
    return this.runTx(companyId, async (tx) => {
      const openShift =
        (userId
          ? await tx.cashierShift.findFirst({
              where: { companyId, userId, status: 'OPEN' },
              orderBy: { openedAt: 'desc' },
              include: { user: { select: { name: true } } },
            })
          : null) ||
        (await tx.cashierShift.findFirst({
          where: { companyId, status: 'OPEN' },
          orderBy: { openedAt: 'desc' },
          include: { user: { select: { name: true } } },
        }));

      if (!openShift) return null;

      const totals = await this.computeShiftTotals(tx, companyId, openShift.id, openShift.openedAt);
      const openingFloat = Number(openShift.openingFloat);
      const systemCashSales = totals.cashSales + totals.kasbonCashCollected;
      const expectedCash = openingFloat + systemCashSales - totals.cashExpenseTotal;

      return {
        id: openShift.id,
        companyId: openShift.companyId,
        userId: openShift.userId,
        cashierName: openShift.user?.name ?? null,
        openingFloat,
        expectedCash,
        actualCash: openShift.actualCash !== null ? Number(openShift.actualCash) : null,
        discrepancy: openShift.discrepancy !== null ? Number(openShift.discrepancy) : null,
        qrisTotal: totals.qrisTotal,
        transferTotal: totals.transferTotal,
        kasbonTotal: totals.kasbonTotal,
        cashExpenseTotal: totals.cashExpenseTotal,
        voidTotal: totals.voidTotal,
        notes: openShift.notes,
        status: openShift.status as unknown as ShiftStatus,
        openedAt: openShift.openedAt,
        closedAt: openShift.closedAt,
        systemCashSales,
        cashSalesCount: totals.cashSalesCount,
        kasbonCashCollected: totals.kasbonCashCollected,
      };
    });
  }

  async openShift(companyId: string, userId: string, dto: OpenShiftDto): Promise<CashierShift> {
    return this.runTx(companyId, async (tx) => {
      const existing = await tx.cashierShift.findFirst({
        where: { companyId, userId, status: 'OPEN' },
      });

      if (existing) {
        throw new BadRequestException(
          'Anda sudah memiliki shift kasir aktif. Tutup shift aktif terlebih dahulu.',
        );
      }

      const created = await tx.cashierShift.create({
        data: {
          companyId,
          userId,
          openingFloat: dto.openingFloat,
          notes: dto.notes,
          status: 'OPEN',
        },
        include: { user: { select: { name: true } } },
      });

      const openingFloat = Number(created.openingFloat);
      return {
        id: created.id,
        companyId: created.companyId,
        userId: created.userId,
        cashierName: created.user?.name ?? null,
        openingFloat,
        expectedCash: openingFloat,
        actualCash: null,
        discrepancy: null,
        qrisTotal: 0,
        transferTotal: 0,
        kasbonTotal: 0,
        cashExpenseTotal: 0,
        voidTotal: 0,
        notes: created.notes,
        status: ShiftStatus.OPEN,
        openedAt: created.openedAt,
        closedAt: null,
        systemCashSales: 0,
        cashSalesCount: 0,
        kasbonCashCollected: 0,
      };
    });
  }

  async closeShift(
    companyId: string,
    actorUserId: string,
    actorRole: string,
    dto: CloseShiftDto,
  ): Promise<CashierShift> {
    return this.runTx(companyId, async (tx) => {
      const openShift =
        (await tx.cashierShift.findFirst({
          where: { companyId, userId: actorUserId, status: 'OPEN' },
          orderBy: { openedAt: 'desc' },
          include: { user: { select: { name: true } } },
        })) ||
        (actorRole === String(Role.OWNER)
          ? await tx.cashierShift.findFirst({
              where: { companyId, status: 'OPEN' },
              orderBy: { openedAt: 'desc' },
              include: { user: { select: { name: true } } },
            })
          : null);

      if (!openShift) {
        throw new NotFoundException('Tidak ada shift kasir aktif yang dapat Anda tutup.');
      }

      if (openShift.userId !== actorUserId && actorRole !== String(Role.OWNER)) {
        throw new ForbiddenException('Anda hanya dapat menutup shift kasir milik Anda sendiri.');
      }

      const totals = await this.computeShiftTotals(tx, companyId, openShift.id, openShift.openedAt);
      const openingFloat = Number(openShift.openingFloat);
      const systemCashSales = totals.cashSales + totals.kasbonCashCollected;
      const expectedCash = openingFloat + systemCashSales - totals.cashExpenseTotal;
      const discrepancy = dto.actualCash - expectedCash;
      const closedAt = new Date();

      const updated = await tx.cashierShift.updateMany({
        where: { id: openShift.id, companyId, status: 'OPEN' },
        data: {
          expectedCash,
          actualCash: dto.actualCash,
          discrepancy,
          qrisTotal: totals.qrisTotal,
          transferTotal: totals.transferTotal,
          kasbonTotal: totals.kasbonTotal,
          cashExpenseTotal: totals.cashExpenseTotal,
          voidTotal: totals.voidTotal,
          closedByUserId: actorUserId,
          notes: dto.notes ?? openShift.notes,
          status: 'CLOSED',
          closedAt,
        },
      });

      if (updated.count === 0) {
        throw new BadRequestException('Shift kasir sudah ditutup sebelumnya.');
      }

      if (tx.auditLog?.create) {
        await tx.auditLog.create({
          data: {
            companyId,
            actorUserId,
            action: 'SHIFT_CLOSED',
            entityType: 'CashierShift',
            entityId: openShift.id,
            metadata: {
              openingFloat,
              expectedCash,
              actualCash: dto.actualCash,
              discrepancy,
            },
          },
        });
      }

      return {
        id: openShift.id,
        companyId: openShift.companyId,
        userId: openShift.userId,
        cashierName: openShift.user?.name ?? null,
        closedByUserId: actorUserId,
        openingFloat,
        expectedCash,
        actualCash: dto.actualCash,
        discrepancy,
        qrisTotal: totals.qrisTotal,
        transferTotal: totals.transferTotal,
        kasbonTotal: totals.kasbonTotal,
        cashExpenseTotal: totals.cashExpenseTotal,
        voidTotal: totals.voidTotal,
        notes: dto.notes ?? openShift.notes,
        status: ShiftStatus.CLOSED,
        openedAt: openShift.openedAt,
        closedAt,
        systemCashSales,
        cashSalesCount: totals.cashSalesCount,
        kasbonCashCollected: totals.kasbonCashCollected,
      };
    });
  }

  async getHistory(companyId: string): Promise<CashierShift[]> {
    return this.runTx(companyId, async (tx) => {
      const shifts = await tx.cashierShift.findMany({
        where: { companyId },
        orderBy: { openedAt: 'desc' },
        take: 50,
        include: { user: { select: { name: true } } },
      });

      return shifts.map((s) => ({
        id: s.id,
        companyId: s.companyId,
        userId: s.userId,
        cashierName: s.user?.name ?? null,
        closedByUserId: s.closedByUserId ?? null,
        openingFloat: Number(s.openingFloat),
        expectedCash: s.expectedCash !== null ? Number(s.expectedCash) : null,
        actualCash: s.actualCash !== null ? Number(s.actualCash) : null,
        discrepancy: s.discrepancy !== null ? Number(s.discrepancy) : null,
        qrisTotal: s.qrisTotal !== null ? Number(s.qrisTotal) : null,
        transferTotal: s.transferTotal !== null ? Number(s.transferTotal) : null,
        kasbonTotal: s.kasbonTotal !== null ? Number(s.kasbonTotal) : null,
        cashExpenseTotal: s.cashExpenseTotal !== null ? Number(s.cashExpenseTotal) : null,
        voidTotal: s.voidTotal !== null ? Number(s.voidTotal) : null,
        notes: s.notes,
        status: s.status as unknown as ShiftStatus,
        openedAt: s.openedAt,
        closedAt: s.closedAt,
      }));
    });
  }
}
