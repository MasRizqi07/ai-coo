import { Injectable } from '@nestjs/common';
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

  async getStats(companyId: string): Promise<DashboardStatsResponse> {
    const startOfTodayWib = getWibStartOfDay(new Date());

    const [
      totalRevenueResult,
      summaryCostAgg,
      kasbonAgg,
      activeCustomersCount,
      products,
      todaySalesCount,
    ] = await Promise.all([
      this.prisma.sale.aggregate({
        where: { companyId, status: 'COMPLETED' },
        _sum: { amount: true },
      }),
      this.prisma.dailySalesSummary.aggregate({
        where: { companyId },
        _sum: { grossRevenue: true, grossCost: true },
      }),
      this.prisma.customer.aggregate({
        where: { companyId, deletedAt: null },
        _sum: { kasbonBalance: true },
      }),
      this.prisma.customer.count({
        where: { companyId, deletedAt: null },
      }),
      this.prisma.product.findMany({
        where: { companyId, deletedAt: null },
        select: { stockQuantity: true, minStockLevel: true },
      }),
      this.prisma.sale.count({
        where: {
          companyId,
          status: 'COMPLETED',
          date: { gte: startOfTodayWib },
        },
      }),
    ]);

    const lowStockAlertsCount = products.filter(
      (p) => p.stockQuantity <= (p.minStockLevel || 10),
    ).length;

    const totalRevenue = Number(totalRevenueResult._sum.amount || 0);
    const totalCost = Number(summaryCostAgg._sum.grossCost || 0);
    const grossProfit = totalCost > 0 ? Math.max(totalRevenue - totalCost, 0) : undefined;
    const unpaidKasbonTotal = Number(kasbonAgg._sum.kasbonBalance || 0);

    return {
      totalRevenue,
      grossProfit,
      unpaidKasbonTotal,
      activeCustomersCount,
      lowStockAlertsCount,
      todaySalesCount,
    };
  }

  async getCharts(companyId: string, requestedDays = 7): Promise<DashboardChartsResponse> {
    const days = [7, 14, 30].includes(requestedDays) ? requestedDays : 7;
    const now = new Date();
    const wibDates = getRecentWibDates(days, now);
    const prevWibDates = getRecentWibDates(days * 2, now).slice(0, days);

    const dailyMap = new Map<string, DailyRevenuePoint>();
    for (const dateStr of wibDates) {
      dailyMap.set(dateStr, {
        date: dateStr,
        displayDate: formatWibAxisLabel(dateStr),
        revenue: 0,
        grossProfit: 0,
        salesCount: 0,
      });
    }

    // Read from materialized DailySalesSummary projection first (CQRS read model)
    const summaries = await this.prisma.dailySalesSummary.findMany({
      where: {
        companyId,
        businessDateWib: {
          in: [...prevWibDates, ...wibDates],
        },
      },
    });

    let prevRevenue = 0;

    if (summaries.length > 0) {
      const prevSet = new Set(prevWibDates);
      for (const row of summaries) {
        const rev = Number(row.grossRevenue || 0);
        const cost = Number(row.grossCost || 0);
        if (dailyMap.has(row.businessDateWib)) {
          const point = dailyMap.get(row.businessDateWib)!;
          point.revenue = rev;
          point.grossProfit = cost > 0 ? Math.max(rev - cost, 0) : 0;
          point.salesCount = row.txCount;
        } else if (prevSet.has(row.businessDateWib)) {
          prevRevenue += rev;
        }
      }
    } else {
      // Fallback for pre-projection legacy records: bounded query in WIB window
      const windowStartUtc = new Date(
        getWibStartOfDay(now).getTime() - (days * 2 - 1) * 24 * 60 * 60 * 1000,
      );
      const sales = await this.prisma.sale.findMany({
        where: {
          companyId,
          status: 'COMPLETED',
          date: { gte: windowStartUtc },
        },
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

    const revenueTrend = wibDates.map((d) => dailyMap.get(d)!);
    const totalWeekRevenue = revenueTrend.reduce((sum, p) => sum + p.revenue, 0);

    let revenueChangePct = 0;
    if (prevRevenue > 0) {
      revenueChangePct = Math.round(((totalWeekRevenue - prevRevenue) / prevRevenue) * 100);
    } else if (totalWeekRevenue > 0) {
      revenueChangePct = 100;
    }

    return {
      revenueTrend,
      totalWeekRevenue,
      revenueChangePct,
      days,
    };
  }
}
