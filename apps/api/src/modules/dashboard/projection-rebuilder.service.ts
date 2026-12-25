import { Injectable } from '@nestjs/common';
import { ProjectionRebuildResponse } from '@ai-coo/shared-types';
import { PrismaService } from '../../common/prisma/prisma.service';
import { toWibDateString } from '../../common/utils/wib-date.util';

interface DailySummaryAcc {
  grossRevenue: number;
  netRevenue: number;
  grossCost: number;
  cashTotal: number;
  qrisTotal: number;
  transferTotal: number;
  kasbonTotal: number;
  voidTotal: number;
  txCount: number;
  voidCount: number;
}

interface DailyCashflowAcc {
  cashIn: number;
  qrisIn: number;
  transferIn: number;
  kasbonIssued: number;
  kasbonCollected: number;
  expenseCashOut: number;
  expenseNonCashOut: number;
  netCashflow: number;
  netProfitEstimate: number;
}

@Injectable()
export class ProjectionRebuilderService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Deterministic CQRS catchup rebuilder: reconstructs DailySalesSummary,
   * ProductVelocityDaily, and DailyCashflowSummary in WIB boundaries from raw ledgers.
   */
  async rebuildForCompany(
    companyId: string,
    actorUserId?: string,
  ): Promise<ProjectionRebuildResponse> {
    return this.prisma.withTenantTransaction(companyId, async (tx) => {
      const [sales, kasbonPayments, expenses] = await Promise.all([
        tx.sale.findMany({
          where: { companyId },
          include: { items: true },
        }),
        tx.kasbonPayment.findMany({
          where: { companyId, voidedAt: null, sale: { status: 'COMPLETED' } },
        }),
        tx.expense.findMany({
          where: { companyId, deletedAt: null },
        }),
      ]);

      const dailyMap = new Map<string, DailySummaryAcc>();
      const cashflowMap = new Map<string, DailyCashflowAcc>();
      const velocityMap = new Map<
        string,
        {
          productId: string;
          businessDateWib: string;
          unitsSold: number;
          revenue: number;
          costTotal: number;
        }
      >();

      const getDaily = (dateWib: string): DailySummaryAcc => {
        let entry = dailyMap.get(dateWib);
        if (!entry) {
          entry = {
            grossRevenue: 0,
            netRevenue: 0,
            grossCost: 0,
            cashTotal: 0,
            qrisTotal: 0,
            transferTotal: 0,
            kasbonTotal: 0,
            voidTotal: 0,
            txCount: 0,
            voidCount: 0,
          };
          dailyMap.set(dateWib, entry);
        }
        return entry;
      };

      const getCashflow = (dateWib: string): DailyCashflowAcc => {
        let entry = cashflowMap.get(dateWib);
        if (!entry) {
          entry = {
            cashIn: 0,
            qrisIn: 0,
            transferIn: 0,
            kasbonIssued: 0,
            kasbonCollected: 0,
            expenseCashOut: 0,
            expenseNonCashOut: 0,
            netCashflow: 0,
            netProfitEstimate: 0,
          };
          cashflowMap.set(dateWib, entry);
        }
        return entry;
      };

      for (const sale of sales) {
        const dateWib = toWibDateString(sale.date);
        const daily = getDaily(dateWib);
        const cf = getCashflow(dateWib);
        const amount = Number(sale.amount || 0);

        if (sale.status === 'VOIDED') {
          daily.voidTotal += amount;
          daily.voidCount += 1;
          continue;
        }

        let saleCost = 0;
        for (const item of sale.items) {
          const itemRevenue = Number(item.priceAtSale) * item.quantity;
          const itemCost = Number(item.costAtSale || 0) * item.quantity;
          saleCost += itemCost;

          if (item.productId) {
            const vKey = `${item.productId}:${dateWib}`;
            const existing = velocityMap.get(vKey);
            if (existing) {
              existing.unitsSold += item.quantity;
              existing.revenue += itemRevenue;
              existing.costTotal += itemCost;
            } else {
              velocityMap.set(vKey, {
                productId: item.productId,
                businessDateWib: dateWib,
                unitsSold: item.quantity,
                revenue: itemRevenue,
                costTotal: itemCost,
              });
            }
          }
        }

        const isKasbon = sale.paymentMethod === 'KASBON';
        daily.grossRevenue += amount;
        daily.grossCost += saleCost;
        daily.txCount += 1;

        if (!isKasbon) {
          daily.netRevenue += amount;
          cf.netCashflow += amount;
        }

        if (sale.paymentMethod === 'CASH') {
          daily.cashTotal += amount;
          cf.cashIn += amount;
        } else if (sale.paymentMethod === 'QRIS') {
          daily.qrisTotal += amount;
          cf.qrisIn += amount;
        } else if (sale.paymentMethod === 'TRANSFER') {
          daily.transferTotal += amount;
          cf.transferIn += amount;
        } else if (isKasbon) {
          daily.kasbonTotal += amount;
          cf.kasbonIssued += amount;
        }

        cf.netProfitEstimate += amount - saleCost;
      }

      for (const kp of kasbonPayments) {
        const dateWib = toWibDateString(kp.paidAt);
        const daily = getDaily(dateWib);
        const cf = getCashflow(dateWib);
        const amt = Number(kp.amount || 0);

        daily.netRevenue += amt;
        cf.kasbonCollected += amt;
        cf.netCashflow += amt;

        if (kp.paymentMethod === 'CASH') {
          daily.cashTotal += amt;
          cf.cashIn += amt;
        } else if (kp.paymentMethod === 'QRIS') {
          daily.qrisTotal += amt;
          cf.qrisIn += amt;
        } else if (kp.paymentMethod === 'TRANSFER') {
          daily.transferTotal += amt;
          cf.transferIn += amt;
        }
      }

      for (const exp of expenses) {
        const dateWib = exp.businessDateWib || toWibDateString(exp.occurredAt);
        const cf = getCashflow(dateWib);
        const amt = Number(exp.amount || 0);

        if (exp.paymentMethod === 'CASH') {
          cf.expenseCashOut += amt;
        } else {
          cf.expenseNonCashOut += amt;
        }
        cf.netCashflow -= amt;
        cf.netProfitEstimate -= amt;
      }

      // Replace tenant projections cleanly inside the same transaction
      await tx.dailySalesSummary.deleteMany({ where: { companyId } });
      await tx.productVelocityDaily.deleteMany({ where: { companyId } });
      await tx.dailyCashflowSummary.deleteMany({ where: { companyId } });

      if (dailyMap.size > 0) {
        await tx.dailySalesSummary.createMany({
          data: Array.from(dailyMap.entries()).map(([businessDateWib, acc]) => ({
            companyId,
            businessDateWib,
            ...acc,
          })),
        });
      }

      if (velocityMap.size > 0) {
        await tx.productVelocityDaily.createMany({
          data: Array.from(velocityMap.values()).map((v) => ({
            companyId,
            ...v,
          })),
        });
      }

      if (cashflowMap.size > 0) {
        await tx.dailyCashflowSummary.createMany({
          data: Array.from(cashflowMap.entries()).map(([businessDateWib, acc]) => ({
            companyId,
            businessDateWib,
            ...acc,
          })),
        });
      }

      const rebuiltAt = new Date();
      await tx.projectionCheckpoint.upsert({
        where: { companyId_name: { companyId, name: 'full_ledger_rebuild' } },
        create: {
          companyId,
          name: 'full_ledger_rebuild',
          lastProcessedAt: rebuiltAt,
          metadata: {
            salesProcessed: sales.length,
            kasbonPaymentsProcessed: kasbonPayments.length,
            expensesProcessed: expenses.length,
          },
        },
        update: {
          lastProcessedAt: rebuiltAt,
          metadata: {
            salesProcessed: sales.length,
            kasbonPaymentsProcessed: kasbonPayments.length,
            expensesProcessed: expenses.length,
          },
        },
      });

      if (tx.auditLog?.create) {
        await tx.auditLog.create({
          data: {
            companyId,
            actorUserId: actorUserId ?? null,
            action: 'PROJECTION_REBUILT',
            entityType: 'ProjectionCheckpoint',
            entityId: 'full_ledger_rebuild',
            metadata: {
              dailySummariesWritten: dailyMap.size,
              productVelocitiesWritten: velocityMap.size,
              cashflowSummariesWritten: cashflowMap.size,
            },
          },
        });
      }

      return {
        companyId,
        salesProcessed: sales.length,
        kasbonPaymentsProcessed: kasbonPayments.length,
        expensesProcessed: expenses.length,
        dailySummariesWritten: dailyMap.size,
        productVelocitiesWritten: velocityMap.size,
        cashflowSummariesWritten: cashflowMap.size,
        rebuiltAt: rebuiltAt.toISOString(),
      };
    });
  }
}
