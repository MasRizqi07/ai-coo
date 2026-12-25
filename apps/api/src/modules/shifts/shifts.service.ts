import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { CashierShift, CloseShiftDto, OpenShiftDto, ShiftStatus } from '@ai-coo/shared-types';

@Injectable()
export class ShiftsService {
  constructor(private readonly prisma: PrismaService) {}

  private async computeShiftCashSales(
    companyId: string,
    shiftId: string,
    openedAt: Date,
  ): Promise<{ systemCashSales: number; cashSalesCount: number }> {
    const [cashSalesAgg, kasbonCashAgg] = await Promise.all([
      this.prisma.sale.aggregate({
        where: {
          companyId,
          status: 'COMPLETED',
          paymentMethod: 'CASH',
          OR: [{ shiftId }, { shiftId: null, date: { gte: openedAt } }],
        },
        _sum: { amount: true },
        _count: { id: true },
      }),
      this.prisma.kasbonPayment.aggregate({
        where: {
          companyId,
          paymentMethod: 'CASH',
          paidAt: { gte: openedAt },
        },
        _sum: { amount: true },
      }),
    ]);

    const cashFromSales = Number(cashSalesAgg._sum.amount || 0);
    const cashFromKasbon = Number(kasbonCashAgg._sum.amount || 0);

    return {
      systemCashSales: cashFromSales + cashFromKasbon,
      cashSalesCount: cashSalesAgg._count.id || 0,
    };
  }

  async getCurrentShift(companyId: string): Promise<CashierShift | null> {
    const openShift = await this.prisma.cashierShift.findFirst({
      where: { companyId, status: 'OPEN' },
      orderBy: { openedAt: 'desc' },
    });

    if (!openShift) return null;

    const { systemCashSales, cashSalesCount } = await this.computeShiftCashSales(
      companyId,
      openShift.id,
      openShift.openedAt,
    );

    const openingFloat = Number(openShift.openingFloat);

    return {
      id: openShift.id,
      companyId: openShift.companyId,
      userId: openShift.userId,
      openingFloat,
      expectedCash: openingFloat + systemCashSales,
      actualCash: openShift.actualCash !== null ? Number(openShift.actualCash) : null,
      discrepancy: openShift.discrepancy !== null ? Number(openShift.discrepancy) : null,
      notes: openShift.notes,
      status: openShift.status as unknown as ShiftStatus,
      openedAt: openShift.openedAt,
      closedAt: openShift.closedAt,
      systemCashSales,
      cashSalesCount,
    };
  }

  async openShift(companyId: string, userId: string, dto: OpenShiftDto): Promise<CashierShift> {
    const existing = await this.prisma.cashierShift.findFirst({
      where: { companyId, status: 'OPEN' },
    });

    if (existing) {
      throw new BadRequestException(
        'Sudah ada shift kasir aktif. Tutup shift aktif terlebih dahulu.',
      );
    }

    const created = await this.prisma.cashierShift.create({
      data: {
        companyId,
        userId,
        openingFloat: dto.openingFloat,
        notes: dto.notes,
        status: 'OPEN',
      },
    });

    const openingFloat = Number(created.openingFloat);
    return {
      id: created.id,
      companyId: created.companyId,
      userId: created.userId,
      openingFloat,
      expectedCash: openingFloat,
      actualCash: null,
      discrepancy: null,
      notes: created.notes,
      status: ShiftStatus.OPEN,
      openedAt: created.openedAt,
      closedAt: null,
      systemCashSales: 0,
      cashSalesCount: 0,
    };
  }

  async closeShift(companyId: string, dto: CloseShiftDto): Promise<CashierShift> {
    const openShift = await this.prisma.cashierShift.findFirst({
      where: { companyId, status: 'OPEN' },
      orderBy: { openedAt: 'desc' },
    });

    if (!openShift) {
      throw new NotFoundException('Tidak ada shift kasir yang sedang aktif.');
    }

    const { systemCashSales, cashSalesCount } = await this.computeShiftCashSales(
      companyId,
      openShift.id,
      openShift.openedAt,
    );

    const openingFloat = Number(openShift.openingFloat);
    const expectedCash = openingFloat + systemCashSales;
    const discrepancy = dto.actualCash - expectedCash;

    const closed = await this.prisma.cashierShift.update({
      where: { id: openShift.id },
      data: {
        expectedCash,
        actualCash: dto.actualCash,
        discrepancy,
        notes: dto.notes ?? openShift.notes,
        status: 'CLOSED',
        closedAt: new Date(),
      },
    });

    return {
      id: closed.id,
      companyId: closed.companyId,
      userId: closed.userId,
      openingFloat,
      expectedCash,
      actualCash: Number(closed.actualCash),
      discrepancy: Number(closed.discrepancy),
      notes: closed.notes,
      status: ShiftStatus.CLOSED,
      openedAt: closed.openedAt,
      closedAt: closed.closedAt,
      systemCashSales,
      cashSalesCount,
    };
  }

  async getHistory(companyId: string): Promise<CashierShift[]> {
    const shifts = await this.prisma.cashierShift.findMany({
      where: { companyId },
      orderBy: { openedAt: 'desc' },
      take: 30,
    });

    return shifts.map((s) => ({
      id: s.id,
      companyId: s.companyId,
      userId: s.userId,
      openingFloat: Number(s.openingFloat),
      expectedCash: s.expectedCash !== null ? Number(s.expectedCash) : null,
      actualCash: s.actualCash !== null ? Number(s.actualCash) : null,
      discrepancy: s.discrepancy !== null ? Number(s.discrepancy) : null,
      notes: s.notes,
      status: s.status as unknown as ShiftStatus,
      openedAt: s.openedAt,
      closedAt: s.closedAt,
    }));
  }
}
