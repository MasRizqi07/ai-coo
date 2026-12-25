import { Injectable } from '@nestjs/common';
import { FastMovingProductStat } from '@ai-coo/shared-types';
import { Money } from '../../../../common/domain/value-objects/money.vo';

export interface AnalyticsCustomer {
  id?: string;
  name: string;
  totalSpent: number | string | Money;
  kasbonBalance?: number | string | Money;
  lastPurchaseAt?: Date | string | null;
}

export interface AnalyticsProduct {
  id: string;
  name: string;
  price?: number | Money;
  costPrice?: number | Money | null;
  stockQuantity: number;
  minStockLevel?: number | null;
}

export interface AnalyticsSaleItem {
  productId?: string | null;
  quantity: number;
  priceAtSale?: number;
  costAtSale?: number | null;
}

export interface AnalyticsSale {
  id?: string;
  status?: string;
  date: Date | string;
  amount: number | string | Money;
  items?: AnalyticsSaleItem[];
}

export interface AnalyticsInput {
  sales: AnalyticsSale[];
  products: AnalyticsProduct[];
  customers: AnalyticsCustomer[];
}

export interface AggregatedMetrics {
  revenueTrend: {
    currentPeriodRevenue: number;
    previousPeriodRevenue: number;
    percentageChange: number;
  };
  topCustomer: {
    name: string;
    totalSpent: number;
  } | null;
  atRiskCustomers: Array<{
    name: string;
    daysSinceLastPurchase: number;
  }>;
  lowStockProducts: Array<{
    name: string;
    stockQuantity: number;
  }>;
  fastestMovingProduct: {
    name: string;
    quantitySold: number;
  } | null;
  topProducts: FastMovingProductStat[];
  unpaidKasbonTotal: number;
  estimatedGrossProfit30d: number | null;
}

function parseNumber(value: number | string | Money | null | undefined): number {
  if (value == null) return 0;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return parseFloat(value) || 0;
  if (typeof value === 'object' && 'amount' in value && typeof value.amount === 'number') {
    return value.amount;
  }
  return 0;
}

function parseDate(value: Date | string | null | undefined): Date {
  if (value instanceof Date) return value;
  if (typeof value === 'string') return new Date(value);
  return new Date(0);
}

@Injectable()
export class AnalyticsService {
  aggregate(data: AnalyticsInput): AggregatedMetrics {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const activeSales = data.sales.filter((s) => s.status !== 'VOIDED');

    // 1. Revenue Trend (last 7 days vs 7 days before that)
    const curPeriodSales = activeSales.filter((s) => parseDate(s.date) >= sevenDaysAgo);
    const prevPeriodSales = activeSales.filter((s) => {
      const d = parseDate(s.date);
      return d < sevenDaysAgo && d >= fourteenDaysAgo;
    });

    const curRevenue = curPeriodSales.reduce((sum, s) => sum + parseNumber(s.amount), 0);
    const prevRevenue = prevPeriodSales.reduce((sum, s) => sum + parseNumber(s.amount), 0);
    let pctChange = 0;
    if (prevRevenue > 0) {
      pctChange = ((curRevenue - prevRevenue) / prevRevenue) * 100;
    } else if (curRevenue > 0) {
      pctChange = 100;
    }

    // 2. Top Customer & Unpaid Kasbon Total
    let topCustomer: { name: string; totalSpent: number } | null = null;
    if (data.customers.length > 0) {
      const sortedCustomers = [...data.customers].sort(
        (a, b) => parseNumber(b.totalSpent) - parseNumber(a.totalSpent),
      );
      const top = sortedCustomers[0];
      if (top && parseNumber(top.totalSpent) > 0) {
        topCustomer = {
          name: top.name,
          totalSpent: parseNumber(top.totalSpent),
        };
      }
    }

    const unpaidKasbonTotal = data.customers.reduce(
      (sum, c) => sum + parseNumber(c.kasbonBalance),
      0,
    );

    // 3. At Risk Customers (no purchase in 14+ days)
    const atRiskCustomers = data.customers
      .filter((c) => {
        if (!c.lastPurchaseAt) return false;
        const lastP = parseDate(c.lastPurchaseAt);
        return lastP < fourteenDaysAgo;
      })
      .map((c) => {
        const lastP = parseDate(c.lastPurchaseAt);
        const diffTime = Math.abs(now.getTime() - lastP.getTime());
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        return {
          name: c.name,
          daysSinceLastPurchase: diffDays,
        };
      });

    // 4. Low Stock Products (stock < minStockLevel or < 15)
    const lowStockProducts = data.products
      .filter((p) => p.stockQuantity < (p.minStockLevel ?? 15))
      .map((p) => ({
        name: p.name,
        stockQuantity: p.stockQuantity,
      }));

    // 5. Fastest Moving Products (O(1) product lookup via Map) + Gross Profit
    const productMap = new Map<string, AnalyticsProduct>();
    for (const p of data.products) {
      productMap.set(p.id, p);
    }

    const productSalesCount = new Map<
      string,
      { productId: string; name: string; unitsSold: number; revenue: number; stockQuantity: number }
    >();
    const recent30DaysSales = activeSales.filter((s) => parseDate(s.date) >= thirtyDaysAgo);

    let hasCostData = false;
    let totalRevenue30d = 0;
    let totalCost30d = 0;

    for (const sale of recent30DaysSales) {
      for (const item of sale.items || []) {
        if (!item.productId) continue;
        const product = productMap.get(item.productId);
        const name = product ? product.name : 'Produk Terhapus';
        const unitPrice = item.priceAtSale ?? parseNumber(product?.price);
        const lineRevenue = unitPrice * item.quantity;
        totalRevenue30d += lineRevenue;

        const unitCost =
          item.costAtSale != null
            ? item.costAtSale
            : product?.costPrice != null
              ? parseNumber(product.costPrice)
              : null;
        if (unitCost !== null) {
          hasCostData = true;
          totalCost30d += unitCost * item.quantity;
        }

        const existing = productSalesCount.get(item.productId);
        if (!existing) {
          productSalesCount.set(item.productId, {
            productId: item.productId,
            name,
            unitsSold: item.quantity,
            revenue: lineRevenue,
            stockQuantity: product?.stockQuantity ?? 0,
          });
        } else {
          existing.unitsSold += item.quantity;
          existing.revenue += lineRevenue;
        }
      }
    }

    const rankedProducts: FastMovingProductStat[] = Array.from(productSalesCount.values())
      .sort((a, b) => b.unitsSold - a.unitsSold)
      .map((p) => {
        const dailyVelocity = p.unitsSold / 30;
        const daysOfStockLeft =
          dailyVelocity > 0 ? Math.max(0, Math.round(p.stockQuantity / dailyVelocity)) : null;
        return {
          productId: p.productId,
          name: p.name,
          unitsSold: p.unitsSold,
          revenue: p.revenue,
          stockQuantity: p.stockQuantity,
          daysOfStockLeft,
        };
      });

    const topProduct = rankedProducts[0] || null;

    return {
      revenueTrend: {
        currentPeriodRevenue: curRevenue,
        previousPeriodRevenue: prevRevenue,
        percentageChange: Math.round(pctChange * 100) / 100,
      },
      topCustomer,
      atRiskCustomers: atRiskCustomers.slice(0, 5),
      lowStockProducts,
      fastestMovingProduct: topProduct
        ? { name: topProduct.name, quantitySold: topProduct.unitsSold }
        : null,
      topProducts: rankedProducts.slice(0, 5),
      unpaidKasbonTotal,
      estimatedGrossProfit30d: hasCostData ? Math.max(totalRevenue30d - totalCost30d, 0) : null,
    };
  }
}
