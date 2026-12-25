import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@ai-coo/database';
import {
  CreateExpenseDto,
  ExpenseCategory,
  ExpenseRecord,
  PaymentMethod,
} from '@ai-coo/shared-types';
import { PrismaService } from '../../common/prisma/prisma.service';
import { toWibDateString } from '../../common/utils/wib-date.util';

@Injectable()
export class ExpensesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    companyId: string,
    options?: { limit?: number; category?: ExpenseCategory; search?: string },
  ): Promise<ExpenseRecord[]> {
    const take = Math.max(1, Math.min(options?.limit || 100, 500));

    return this.prisma.withTenantTransaction(companyId, async (tx) => {
      const where: Prisma.ExpenseWhereInput = {
        companyId,
        deletedAt: null,
        ...(options?.category ? { category: options.category } : {}),
        ...(options?.search
          ? { description: { contains: options.search, mode: 'insensitive' } }
          : {}),
      };

      const rows = await tx.expense.findMany({
        where,
        orderBy: { occurredAt: 'desc' },
        take,
        include: { recordedBy: { select: { name: true } } },
      });

      return rows.map((e) => ({
        id: e.id,
        companyId: e.companyId,
        shiftId: e.shiftId,
        recordedByUserId: e.recordedByUserId,
        recordedByName: e.recordedBy?.name ?? null,
        category: e.category as unknown as ExpenseCategory,
        amount: Number(e.amount),
        paymentMethod: e.paymentMethod as unknown as PaymentMethod,
        description: e.description,
        businessDateWib: e.businessDateWib,
        occurredAt: e.occurredAt,
        createdAt: e.createdAt,
      }));
    });
  }

  async create(
    companyId: string,
    actorUserId: string,
    dto: CreateExpenseDto,
  ): Promise<ExpenseRecord> {
    const occurredAt = dto.occurredAt ? new Date(dto.occurredAt) : new Date();
    const businessDateWib = toWibDateString(occurredAt);
    const paymentMethod = dto.paymentMethod || PaymentMethod.CASH;

    return this.prisma.withTenantTransaction(companyId, async (tx) => {
      let activeShiftId: string | null = null;
      if (paymentMethod === PaymentMethod.CASH) {
        const shift = await tx.cashierShift.findFirst({
          where: { companyId, userId: actorUserId, status: 'OPEN' },
          orderBy: { openedAt: 'desc' },
          select: { id: true },
        });
        activeShiftId = shift?.id ?? null;
      }

      const created = await tx.expense.create({
        data: {
          companyId,
          shiftId: activeShiftId,
          recordedByUserId: actorUserId,
          category: dto.category,
          amount: dto.amount,
          paymentMethod,
          description: dto.description.trim(),
          businessDateWib,
          occurredAt,
        },
        include: { recordedBy: { select: { name: true } } },
      });

      const isCash = paymentMethod === PaymentMethod.CASH;
      await tx.dailyCashflowSummary.upsert({
        where: { companyId_businessDateWib: { companyId, businessDateWib } },
        create: {
          companyId,
          businessDateWib,
          expenseCashOut: isCash ? dto.amount : 0,
          expenseNonCashOut: isCash ? 0 : dto.amount,
          netCashflow: -dto.amount,
          netProfitEstimate: -dto.amount,
        },
        update: {
          expenseCashOut: isCash ? { increment: dto.amount } : undefined,
          expenseNonCashOut: isCash ? undefined : { increment: dto.amount },
          netCashflow: { decrement: dto.amount },
          netProfitEstimate: { decrement: dto.amount },
        },
      });

      return {
        id: created.id,
        companyId: created.companyId,
        shiftId: created.shiftId,
        recordedByUserId: created.recordedByUserId,
        recordedByName: created.recordedBy?.name ?? null,
        category: created.category as unknown as ExpenseCategory,
        amount: Number(created.amount),
        paymentMethod: created.paymentMethod as unknown as PaymentMethod,
        description: created.description,
        businessDateWib: created.businessDateWib,
        occurredAt: created.occurredAt,
        createdAt: created.createdAt,
      };
    });
  }

  async remove(companyId: string, actorUserId: string, id: string): Promise<{ success: boolean }> {
    return this.prisma.withTenantTransaction(companyId, async (tx) => {
      const existing = await tx.expense.findFirst({
        where: { id, companyId, deletedAt: null },
      });
      if (!existing) {
        throw new NotFoundException('Catatan pengeluaran tidak ditemukan.');
      }

      await tx.expense.update({
        where: { id: existing.id },
        data: { deletedAt: new Date() },
      });

      const amount = Number(existing.amount);
      const isCash = existing.paymentMethod === 'CASH';
      await tx.dailyCashflowSummary.updateMany({
        where: { companyId, businessDateWib: existing.businessDateWib },
        data: {
          expenseCashOut: isCash ? { decrement: amount } : undefined,
          expenseNonCashOut: isCash ? undefined : { decrement: amount },
          netCashflow: { increment: amount },
          netProfitEstimate: { increment: amount },
        },
      });

      await tx.auditLog.create({
        data: {
          companyId,
          actorUserId,
          action: 'EXPENSE_DELETED',
          entityType: 'Expense',
          entityId: existing.id,
          metadata: { amount, category: existing.category, description: existing.description },
        },
      });

      return { success: true };
    });
  }
}
