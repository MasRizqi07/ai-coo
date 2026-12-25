import { NotFoundException } from '@nestjs/common';
import { ExpenseCategory, PaymentMethod } from '@ai-coo/shared-types';
import { ExpensesService } from './expenses.service';
import { PrismaService } from '../../common/prisma/prisma.service';

describe('ExpensesService', () => {
  const createMockPrisma = () => {
    const tx = {
      cashierShift: {
        findFirst: jest.fn(),
      },
      expense: {
        create: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
      },
      dailyCashflowSummary: {
        upsert: jest.fn(),
        updateMany: jest.fn(),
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

  it('links CASH expenses to active open shift and updates daily cashflow summary', async () => {
    const { prisma, tx } = createMockPrisma();
    const service = new ExpensesService(prisma);

    tx.cashierShift.findFirst.mockResolvedValue({ id: 'shift-1' });
    tx.expense.create.mockResolvedValue({
      id: 'exp-1',
      companyId: 'comp-1',
      shiftId: 'shift-1',
      recordedByUserId: 'user-1',
      recordedBy: { name: 'Budi' },
      category: 'BAHAN_BAKU',
      amount: 55000,
      paymentMethod: 'CASH',
      description: 'Beli es batu dan susu',
      businessDateWib: '2026-12-25',
      occurredAt: new Date('2026-12-25T03:00:00Z'),
      createdAt: new Date('2026-12-25T03:00:00Z'),
    });

    const result = await service.create('comp-1', 'user-1', {
      category: ExpenseCategory.BAHAN_BAKU,
      amount: 55000,
      paymentMethod: PaymentMethod.CASH,
      description: 'Beli es batu dan susu',
    });

    expect(result.shiftId).toBe('shift-1');
    expect(result.amount).toBe(55000);
    expect(tx.dailyCashflowSummary.upsert).toHaveBeenCalledTimes(1);
  });

  it('throws NotFoundException when deleting a non-existent expense', async () => {
    const { prisma, tx } = createMockPrisma();
    const service = new ExpensesService(prisma);

    tx.expense.findFirst.mockResolvedValue(null);

    await expect(service.remove('comp-1', 'user-1', 'missing-id')).rejects.toThrow(
      NotFoundException,
    );
  });
});
