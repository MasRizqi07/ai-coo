import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Role } from '@ai-coo/shared-types';
import { ShiftsService } from './shifts.service';
import { PrismaService } from '../../common/prisma/prisma.service';

describe('ShiftsService', () => {
  const createMockPrisma = () => {
    const tx = {
      cashierShift: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        updateMany: jest.fn(),
      },
      sale: {
        aggregate: jest.fn(),
      },
      kasbonPayment: {
        aggregate: jest.fn(),
      },
      expense: {
        aggregate: jest.fn(),
      },
      auditLog: {
        create: jest.fn(),
      },
    };

    const prisma = {
      ...tx,
      withTenantTransaction: jest.fn((_companyId: string, fn: (t: typeof tx) => unknown) => fn(tx)),
    };

    return { prisma: prisma as unknown as PrismaService, tx };
  };

  it('computes expectedCash by adding cash sales & kasbon cash and subtracting cash expenses', async () => {
    const { prisma, tx } = createMockPrisma();
    const service = new ShiftsService(prisma);

    const openedAt = new Date('2026-12-25T01:00:00Z');
    tx.cashierShift.findFirst.mockResolvedValue({
      id: 'shift-1',
      companyId: 'comp-1',
      userId: 'user-1',
      openingFloat: 200000,
      actualCash: null,
      discrepancy: null,
      notes: 'Shift Pagi',
      status: 'OPEN',
      openedAt,
      closedAt: null,
      user: { name: 'Rina' },
    });

    tx.sale.aggregate
      .mockResolvedValueOnce({ _sum: { amount: 500000 }, _count: { id: 10 } }) // CASH
      .mockResolvedValueOnce({ _sum: { amount: 150000 } }) // QRIS
      .mockResolvedValueOnce({ _sum: { amount: 100000 } }) // TRANSFER
      .mockResolvedValueOnce({ _sum: { amount: 80000 } }) // KASBON
      .mockResolvedValueOnce({ _sum: { amount: 25000 } }); // VOID
    tx.kasbonPayment.aggregate.mockResolvedValue({ _sum: { amount: 50000 }, _count: { id: 1 } });
    tx.expense.aggregate.mockResolvedValue({ _sum: { amount: 75000 } });

    const result = await service.getCurrentShift('comp-1', 'user-1');

    expect(result).not.toBeNull();
    // 200k float + (500k cash + 50k kasbon cash) - 75k expense = 675k
    expect(result?.expectedCash).toBe(675000);
    expect(result?.qrisTotal).toBe(150000);
    expect(result?.transferTotal).toBe(100000);
    expect(result?.kasbonTotal).toBe(80000);
    expect(result?.cashExpenseTotal).toBe(75000);
    expect(result?.voidTotal).toBe(25000);
    expect(result?.cashierName).toBe('Rina');
  });

  it('blocks opening a second shift for the same cashier', async () => {
    const { prisma, tx } = createMockPrisma();
    const service = new ShiftsService(prisma);

    tx.cashierShift.findFirst.mockResolvedValue({ id: 'shift-open' });

    await expect(service.openShift('comp-1', 'user-1', { openingFloat: 100000 })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('prevents STAFF from closing another cashier shift', async () => {
    const { prisma, tx } = createMockPrisma();
    const service = new ShiftsService(prisma);

    tx.cashierShift.findFirst.mockResolvedValueOnce({
      id: 'shift-other',
      companyId: 'comp-1',
      userId: 'other-cashier',
      openingFloat: 100000,
      openedAt: new Date(),
      status: 'OPEN',
    });

    await expect(
      service.closeShift('comp-1', 'staff-1', Role.STAFF, { actualCash: 100000 }),
    ).rejects.toThrow(ForbiddenException);
  });
});
