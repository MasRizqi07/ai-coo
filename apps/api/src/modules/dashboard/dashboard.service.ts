import { Injectable } from '@nestjs/common';
import { Prisma } from '@ai-coo/database';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  DailyRevenuePoint,
  DashboardChartsResponse,
  DashboardStatsResponse,
} from '@ai-coo/shared-types';
import {
  formatWibAxisLabel,
  getRecentWibDates,
  getWibStartOfDay,
  toWibDateString,
} from '../../common/utils/wib-date.util';

@Injectable()
export class DashboardService {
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

  async getStats(companyId: string): Promise<DashboardStatsResponse> {
    const now = new Date();
    const startOfTodayWib = getWibStartOfDay(now);
    const todayWib = toWibDateString(now);

    return this.runTx(companyId, async (tx) => {
      const [
        totalRevenueResult,
        todayRevenueResult,
        summaryAgg,
        expenseAgg,
        todayExpenseAgg,
        kasbonAgg,
        activeCustomersCount,
        products,
        todaySalesCount,
        openShift,
        unpaidKasbonSales,
      ] = await Promise.all([
        tx.sale.aggregate({
          where: { companyId, status: 'COMPLETED' },
          _sum: { amount: true },
        }),
        tx.sale.aggregate({
          where: { companyId, status: 'COMPLETED', date: { gte: startOfTodayWib } },
          _sum: { amount: true },
        }),
        tx.dailySalesSummary.aggregate({
          where: { companyId },
          _sum: { grossRevenue: true, grossCost: true },
        }),
        tx.expense.aggregate({
          where: { companyId, deletedAt: null },
          _sum: { amount: true },
        }),
        tx.expense.aggregate({
          where: { companyId, deletedAt: null, businessDateWib: todayWib },
          _sum: { amount: true },
        }),
        tx.customer.aggregate({
          where: { companyId, deletedAt: null },
          _sum: { kasbonBalance: true },
        }),
        tx.customer.count({
          where: { companyId, deletedAt: null },
        }),
        tx.product.findMany({
          where: { companyId, deletedAt: null },
          select: { stockQuantity: true, minStockLevel: true },
        }),
        tx.sale.count({
          where: { companyId, status: 'COMPLETED', date: { gte: startOfTodayWib } },
        }),
        tx.cashierShift.findFirst({
          where: { companyId, status: 'OPEN' },
          orderBy: { openedAt: 'desc' },
          include: { user: { select: { name: true } } },
        }),
        tx.sale.findMany({
          where: {
            companyId,
            status: 'COMPLETED',
            paymentMethod: 'KASBON',
            paymentStatus: { in: ['UNPAID', 'PARTIAL'] },
          },
          orderBy: [{ dueDate: 'asc' }, { date: 'asc' }],
          take: 5,
          include: { customer: { select: { name: true, phone: true } } },
        }),
      ]);

      const lowStockAlertsCount = products.filter(
        (p) => p.stockQuantity <= (p.minStockLevel || 10),
      ).length;
      const criticalStockAlertsCount = products.filter((p) => p.stockQuantity <= 5).length;

      const totalRevenue = Number(totalRevenueResult._sum.amount || 0);
      const todayRevenue = Number(todayRevenueResult._sum.amount || 0);
      const projectedRevenue = Number(summaryAgg._sum.grossRevenue || 0);
      const totalCost = Number(summaryAgg._sum.grossCost || 0);
      const totalExpenses = Number(expenseAgg._sum.amount || 0);
      const todayExpenses = Number(todayExpenseAgg._sum.amount || 0);

      // Report true profit without clamping negative margin to 0
      const grossProfit = totalCost > 0 ? projectedRevenue - totalCost : null;
      const netProfit =
        grossProfit !== null
          ? grossProfit - totalExpenses
          : totalExpenses > 0
            ? totalRevenue - totalExpenses
            : null;
      const unpaidKasbonTotal = Number(kasbonAgg._sum.kasbonBalance || 0);

      let activeShiftSummary: DashboardStatsResponse['activeShift'] = null;
      if (openShift) {
        const [shiftCash, shiftKasbonCash, shiftCashExp] = await Promise.all([
          tx.sale.aggregate({
            where: {
              companyId,
              status: 'COMPLETED',
              paymentMethod: 'CASH',
              OR: [{ shiftId: openShift.id }, { shiftId: null, date: { gte: openShift.openedAt } }],
            },
            _sum: { amount: true },
          }),
          tx.kasbonPayment.aggregate({
            where: {
              companyId,
              paymentMethod: 'CASH',
              voidedAt: null,
              sale: { status: 'COMPLETED' },
              OR: [
                { shiftId: openShift.id },
                { shiftId: null, paidAt: { gte: openShift.openedAt } },
              ],
            },
            _sum: { amount: true },
          }),
          tx.expense.aggregate({
            where: {
              companyId,
              deletedAt: null,
              paymentMethod: 'CASH',
              OR: [
                { shiftId: openShift.id },
                { shiftId: null, occurredAt: { gte: openShift.openedAt } },
              ],
            },
            _sum: { amount: true },
          }),
        ]);

        const expectedCash =
          Number(openShift.openingFloat) +
          Number(shiftCash._sum.amount || 0) +
          Number(shiftKasbonCash._sum.amount || 0) -
          Number(shiftCashExp._sum.amount || 0);

        activeShiftSummary = {
          id: openShift.id,
          cashierName: openShift.user?.name || 'Kasir',
          openedAt: openShift.openedAt.toISOString(),
          expectedCash,
        };
      }

      const overdueKasbon = unpaidKasbonSales.map((s) => ({
        saleId: s.id,
        receiptNumber: s.receiptNumber,
        customerName: s.customer?.name || 'Pelanggan',
        customerPhone: s.customer?.phone ?? null,
        remainingAmount: Math.max(Number(s.amount) - Number(s.paidAmount || 0), 0),
        dueDate: s.dueDate ? s.dueDate.toISOString() : null,
        saleDate: s.date.toISOString(),
      }));

      return {
        totalRevenue,
        todayRevenue,
        todayExpenses,
        grossProfit,
        totalExpenses,
        netProfit,
        unpaidKasbonTotal,
        activeCustomersCount,
        lowStockAlertsCount,
        criticalStockAlertsCount,
        todaySalesCount,
        activeShift: activeShiftSummary,
        overdueKasbon,
      };
    });
  }

  async getCharts(companyId: string, requestedDays = 7): Promise<DashboardChartsResponse> {
    const days = [7, 14, 30].includes(requestedDays) ? requestedDays : 7;
    const now = new Date();
    const wibDates = getRecentWibDates(days, now);
    const prevWibDates = getRecentWibDates(days * 2, now).slice(0, days);
    const allDates = [...prevWibDates, ...wibDates];

    const dailyMap = new Map<string, DailyRevenuePoint>();
    for (const dateStr of wibDates) {
      dailyMap.set(dateStr, {
        date: dateStr,
        displayDate: formatWibAxisLabel(dateStr),
        revenue: 0,
        grossProfit: 0,
        expenses: 0,
        netProfit: 0,
        salesCount: 0,
      });
    }

    return this.runTx(companyId, async (tx) => {
      const [summaries, cashflows] = await Promise.all([
        tx.dailySalesSummary.findMany({
          where: { companyId, businessDateWib: { in: allDates } },
        }),
        tx.dailyCashflowSummary.findMany({
          where: { companyId, businessDateWib: { in: wibDates } },
        }),
      ]);

      let prevRevenue = 0;

      if (summaries.length > 0) {
        const prevSet = new Set(prevWibDates);
        for (const row of summaries) {
          const rev = Number(row.grossRevenue || 0);
          const cost = Number(row.grossCost || 0);
          if (dailyMap.has(row.businessDateWib)) {
            const point = dailyMap.get(row.businessDateWib)!;
            point.revenue = rev;
            point.grossProfit = cost > 0 ? rev - cost : 0;
            point.salesCount = row.txCount;
          } else if (prevSet.has(row.businessDateWib)) {
            prevRevenue += rev;
          }
        }
      } else {
        const windowStartUtc = new Date(
          getWibStartOfDay(now).getTime() - (days * 2 - 1) * 24 * 60 * 60 * 1000,
        );
        const sales = await tx.sale.findMany({
          where: { companyId, status: 'COMPLETED', date: { gte: windowStartUtc } },
          select: { amount: true, date: true },
        });

        const prevSet = new Set(prevWibDates);
        for (const s of sales) {
          const sWib = toWibDateString(new Date(s.date));
          const amt = Number(s.amount || 0);
          if (dailyMap.has(sWib)) {
            const point = dailyMap.get(sWib)!;
            point.revenue += amt;
            point.salesCount += 1;
          } else if (prevSet.has(sWib)) {
            prevRevenue += amt;
          }
        }
      }

      for (const cf of cashflows) {
        const point = dailyMap.get(cf.businessDateWib);
        if (point) {
          const expTotal = Number(cf.expenseCashOut || 0) + Number(cf.expenseNonCashOut || 0);
          point.expenses = expTotal;
          point.netProfit = Number(cf.netProfitEstimate || 0);
        }
      }

      const revenueTrend = wibDates.map((d) => dailyMap.get(d)!);
      const totalPeriodRevenue = revenueTrend.reduce((sum, p) => sum + p.revenue, 0);

      let revenueChangePct = 0;
      if (prevRevenue > 0) {
        revenueChangePct = Math.round(((totalPeriodRevenue - prevRevenue) / prevRevenue) * 100);
      } else if (totalPeriodRevenue > 0) {
        revenueChangePct = 100;
      }

      return {
        revenueTrend,
        totalPeriodRevenue,
        totalWeekRevenue: totalPeriodRevenue,
        revenueChangePct,
        days,
      };
    });
  }
}
