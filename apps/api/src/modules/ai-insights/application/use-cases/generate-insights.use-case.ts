import { Injectable, Inject, HttpException, HttpStatus } from '@nestjs/common';
import { Logger } from '@ai-coo/logger';
import { z } from 'zod';
import Redis from 'ioredis';
import { ConfigService } from '@nestjs/config';
import { FastMovingProductStat, InsightActionItem, InsightPayload } from '@ai-coo/shared-types';
import {
  IProductRepository,
  PRODUCT_REPOSITORY,
} from '../../../products/domain/repositories/product.repository.interface';
import {
  ICustomerRepository,
  CUSTOMER_REPOSITORY,
} from '../../../customers/domain/repositories/customer.repository.interface';
import {
  ISaleRepository,
  SALE_REPOSITORY,
} from '../../../sales/domain/repositories/sale.repository.interface';
import {
  IInsightRepository,
  INSIGHT_REPOSITORY,
} from '../../domain/repositories/insight.repository.interface';
import { IAIProvider, AI_PROVIDER } from '../../domain/services/ai-provider.interface';
import { AggregatedMetrics, AnalyticsService } from '../services/analytics.service';
import { TenantContext } from '../../../../common/context/tenant-context';
import { normalizeInsightPayload } from '../../infrastructure/persistence/prisma-insight.repository';

const actionItemSchema = z.object({
  targetType: z.enum(['PRODUCT', 'CUSTOMER', 'INVENTORY', 'OTHER']),
  targetName: z.string(),
  action: z.string(),
  reason: z.string(),
  whatsappMessage: z.string().optional(),
});

const canonicalInsightSchema = z.object({
  summary: z.string(),
  risks: z.array(z.string()),
  opportunities: z.array(z.string()),
  actionItems: z.array(actionItemSchema),
});

@Injectable()
export class GenerateInsightsUseCase {
  private readonly logger = new Logger({ service: 'GenerateInsightsUseCase' });
  private readonly redis: Redis;
  private readonly manualCooldowns = new Map<string, number>();

  constructor(
    @Inject(PRODUCT_REPOSITORY)
    private readonly productRepository: IProductRepository,
    @Inject(CUSTOMER_REPOSITORY)
    private readonly customerRepository: ICustomerRepository,
    @Inject(SALE_REPOSITORY)
    private readonly saleRepository: ISaleRepository,
    @Inject(INSIGHT_REPOSITORY)
    private readonly insightRepository: IInsightRepository,
    @Inject(AI_PROVIDER)
    private readonly aiProvider: IAIProvider,
    private readonly analyticsService: AnalyticsService,
    private readonly configService: ConfigService,
  ) {
    const host = this.configService.get<string>('REDIS_HOST') || '127.0.0.1';
    const port = Number(this.configService.get<number>('REDIS_PORT')) || 6379;
    this.redis = new Redis({
      host,
      port,
      lazyConnect: true,
      enableOfflineQueue: false,
      maxRetriesPerRequest: 1,
      retryStrategy: (times) => {
        if (times > 3) {
          return 30000;
        }
        return Math.min(times * 1000, 5000);
      },
    });

    this.redis.on('error', (err) => {
      this.logger.warn(`Redis connection offline: ${err.message}. Using database fallback.`);
    });
  }

  /**
   * Cache-first read for GET /ai-insights/latest.
   * Never invokes OpenAI synchronously on page load.
   */
  async getLatest(companyId: string): Promise<InsightPayload> {
    const cacheKey = `insight:latest:${companyId}`;

    // Tier 1: Redis hot cache
    try {
      if (this.redis.status === 'ready') {
        const cached = await this.redis.get(cacheKey);
        if (cached) {
          return normalizeInsightPayload(JSON.parse(cached), { source: 'cache' });
        }
      }
    } catch {
      // Fall through to DB
    }

    // Tier 2: Latest persisted insight in PostgreSQL
    const dbInsight = await this.insightRepository.findLatest(companyId);
    if (dbInsight) {
      try {
        if (this.redis.status === 'ready') {
          await this.redis.setex(cacheKey, 24 * 60 * 60, JSON.stringify(dbInsight));
        }
      } catch {
        // Non-blocking cache warm failure
      }
      return { ...dbInsight, source: 'database', isStale: false };
    }

    // Tier 3: Deterministic brief built directly from real database metrics
    return this.buildDeterministicBrief(companyId);
  }

  /**
   * Rate-limited manual trigger for POST /ai-insights/generate.
   */
  async generateManual(companyId: string): Promise<InsightPayload> {
    const now = Date.now();
    const lastTriggered = this.manualCooldowns.get(companyId) || 0;
    const cooldownMs = 30_000;

    if (now - lastTriggered < cooldownMs) {
      const waitSeconds = Math.ceil((cooldownMs - (now - lastTriggered)) / 1000);
      throw new HttpException(
        `Harap tunggu ${waitSeconds} detik sebelum memicu analisis AI baru.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    this.manualCooldowns.set(companyId, now);
    return this.execute(companyId);
  }

  /**
   * Returns persisted historical AI insights (up to 14 days).
   */
  async getHistory(companyId: string, limit = 14): Promise<InsightPayload[]> {
    if (this.insightRepository.findHistory) {
      return this.insightRepository.findHistory(companyId, limit);
    }
    const latest = await this.insightRepository.findLatest(companyId);
    return latest ? [latest] : [];
  }

  /**
   * Returns real fast-moving product velocity metrics for the Insights view.
   */
  async getProductVelocity(companyId: string): Promise<FastMovingProductStat[]> {
    return TenantContext.run(companyId, async () => {
      const [products, sales] = await Promise.all([
        this.productRepository.findAll(),
        this.saleRepository.findAll(),
      ]);
      const metrics = this.analyticsService.aggregate({
        sales,
        products,
        customers: [],
      });
      return metrics.topProducts;
    });
  }

  /**
   * Generates a fresh AI insight via OpenAI (called by scheduled BullMQ worker or manual trigger).
   */
  async execute(companyId: string): Promise<InsightPayload> {
    const cacheKey = `insight:latest:${companyId}`;

    try {
      const insight = await this.generateFresh(companyId);

      try {
        if (this.redis.status === 'ready') {
          await this.redis.setex(cacheKey, 24 * 60 * 60, JSON.stringify(insight));
        }
      } catch (cacheErr) {
        this.logger.warn(
          `Failed to set Redis cache: ${cacheErr instanceof Error ? cacheErr.message : String(cacheErr)}`,
        );
      }

      return insight;
    } catch (error) {
      this.logger.error(
        `Failed to generate fresh AI insight for company ${companyId}. Attempting fallback.`,
        error,
      );

      // Fallback 1: Redis cache
      try {
        if (this.redis.status === 'ready') {
          const cached = await this.redis.get(cacheKey);
          if (cached) {
            return {
              ...normalizeInsightPayload(JSON.parse(cached)),
              isStale: true,
              source: 'cache',
            };
          }
        }
      } catch {
        // Ignore cache error
      }

      // Fallback 2: Database history
      const dbInsight = await this.insightRepository.findLatest(companyId);
      if (dbInsight) {
        return { ...dbInsight, isStale: true, source: 'database' };
      }

      // Fallback 3: Deterministic brief grounded in real metrics
      const deterministic = await this.buildDeterministicBrief(companyId);
      return { ...deterministic, isStale: true };
    }
  }

  private async buildDeterministicBrief(companyId: string): Promise<InsightPayload> {
    return TenantContext.run(companyId, async () => {
      const [products, customers, sales] = await Promise.all([
        this.productRepository.findAll(),
        this.customerRepository.findAll(),
        this.saleRepository.findAll(),
      ]);

      const metrics = this.analyticsService.aggregate({ sales, products, customers });
      const hasData = sales.length > 0 || products.length > 0 || customers.length > 0;

      if (!hasData) {
        return {
          summary:
            'Selamat datang di AI COO! Catat produk dan transaksi kasir pertama Anda agar briefing operasional harian dapat disusun dari data aktual toko.',
          risks: ['Belum ada data transaksi yang cukup untuk menyusun analisis risiko saat ini.'],
          opportunities: [
            'Mulai catat penjualan di Kasir POS dan daftarkan pelanggan tetap di CRM untuk analisis retensi otomatis.',
          ],
          actionItems: [],
          generatedAt: new Date().toISOString(),
          isStale: false,
          source: 'deterministic',
        };
      }

      const risks: string[] = [];
      const opportunities: string[] = [];
      const actionItems: InsightActionItem[] = [];

      if (metrics.lowStockProducts.length > 0) {
        const firstLow = metrics.lowStockProducts[0];
        risks.push(
          `${metrics.lowStockProducts.length} produk stoknya menipis, termasuk ${firstLow.name} (sisa ${firstLow.stockQuantity} unit).`,
        );
        actionItems.push({
          targetType: 'PRODUCT',
          targetName: firstLow.name,
          action: `Restock ${firstLow.name} sebelum jam ramai.`,
          reason: `Sisa stok saat ini ${firstLow.stockQuantity} unit, berisiko kehabisan.`,
        });
      }

      if (metrics.atRiskCustomers.length > 0) {
        const firstRisk = metrics.atRiskCustomers[0];
        risks.push(
          `${metrics.atRiskCustomers.length} pelanggan belum bertransaksi lagi lebih dari 14 hari (misalnya ${firstRisk.name}).`,
        );
        actionItems.push({
          targetType: 'CUSTOMER',
          targetName: firstRisk.name,
          action: `Kirim pesan sapaan WhatsApp ke ${firstRisk.name}.`,
          reason: `Sudah ${firstRisk.daysSinceLastPurchase} hari sejak transaksi terakhir.`,
          whatsappMessage: `Halo Kak ${firstRisk.name}, sudah lama tidak mampir ke toko kami. Yuk berkunjung lagi hari ini!`,
        });
      }

      if (metrics.unpaidKasbonTotal > 0) {
        risks.push(
          `Terdapat piutang Kasbon belum lunas sebesar Rp ${metrics.unpaidKasbonTotal.toLocaleString('id-ID')}.`,
        );
      }

      if (metrics.fastestMovingProduct) {
        opportunities.push(
          `Produk terlaris 30 hari terakhir adalah ${metrics.fastestMovingProduct.name} (${metrics.fastestMovingProduct.quantitySold} unit terjual). Pertimbangkan paket bundling di kasir.`,
        );
      }

      if (metrics.topCustomer) {
        opportunities.push(
          `${metrics.topCustomer.name} adalah pelanggan terbaik dengan total belanja Rp ${metrics.topCustomer.totalSpent.toLocaleString('id-ID')}. Berikan penawaran khusus pelanggan loyal.`,
        );
      }

      if (risks.length === 0) {
        risks.push('Tidak ada peringatan stok kritis atau churn pelanggan yang mendesak saat ini.');
      }
      if (opportunities.length === 0) {
        opportunities.push(
          'Pertahankan pencatatan transaksi kasir dan lengkapi harga modal (HPP) produk untuk analisis margin.',
        );
      }

      const trendText =
        metrics.revenueTrend.percentageChange >= 0
          ? `naik ${metrics.revenueTrend.percentageChange}%`
          : `turun ${Math.abs(metrics.revenueTrend.percentageChange)}%`;

      return {
        summary: `Omset 7 hari terakhir tercatat Rp ${metrics.revenueTrend.currentPeriodRevenue.toLocaleString('id-ID')} (${trendText} dibanding 7 hari sebelumnya). Terdapat ${metrics.lowStockProducts.length} SKU stok menipis dan ${metrics.atRiskCustomers.length} pelanggan perlu disapa ulang.`,
        risks,
        opportunities,
        actionItems,
        generatedAt: new Date().toISOString(),
        isStale: false,
        source: 'deterministic',
      };
    });
  }

  private buildPrompt(metrics: AggregatedMetrics): string {
    return `
Anda adalah AI Chief Operating Officer (COO) untuk UMKM di Indonesia.
Analisis metrik terverifikasi berikut untuk menyusun briefing harian, risiko, peluang, dan rencana tindakan konkret dalam Bahasa Indonesia.

Metrik Terverifikasi:
1. Tren Pendapatan (7 hari terakhir vs 7 hari sebelumnya):
   - Pendapatan Periode Ini: Rp ${metrics.revenueTrend.currentPeriodRevenue}
   - Pendapatan Periode Sebelumnya: Rp ${metrics.revenueTrend.previousPeriodRevenue}
   - Perubahan Persentase: ${metrics.revenueTrend.percentageChange}%
2. Piutang Kasbon Belum Lunas: Rp ${metrics.unpaidKasbonTotal}
3. Estimasi Laba Kotor 30 Hari: ${metrics.estimatedGrossProfit30d !== null ? `Rp ${metrics.estimatedGrossProfit30d}` : 'Belum ada data HPP produk'}
4. Pelanggan Terbaik: ${metrics.topCustomer ? `${metrics.topCustomer.name} (Total Belanja: Rp ${metrics.topCustomer.totalSpent})` : 'Tidak ada'}
5. Pelanggan Berisiko (tidak berbelanja >= 14 hari):
${metrics.atRiskCustomers.map((c) => `   - ${c.name} (terakhir beli ${c.daysSinceLastPurchase} hari lalu)`).join('\n') || '   - Tidak ada'}
6. Produk Stok Menipis:
${metrics.lowStockProducts.map((p) => `   - ${p.name} (Stok: ${p.stockQuantity} unit)`).join('\n') || '   - Tidak ada'}
7. Produk Terlaris (30 hari terakhir): ${metrics.fastestMovingProduct ? `${metrics.fastestMovingProduct.name} (${metrics.fastestMovingProduct.quantitySold} unit terjual)` : 'Tidak ada'}

ATURAN KETAT:
- JANGAN merekayasa nama pelanggan atau produk baru yang tidak tercantum di atas.
- JANGAN merekayasa angka keuangan atau stok baru yang tidak tercantum di atas.
- Tulis tanggapan dalam Bahasa Indonesia yang ringkas, taktis, tanpa em dash, dan mudah dieksekusi pemilik UMKM.
- Wajib mengembalikan objek JSON sesuai skema camelCase.
`;
  }

  private async generateFresh(companyId: string): Promise<InsightPayload> {
    return TenantContext.run(companyId, async () => {
      const [products, customers, sales] = await Promise.all([
        this.productRepository.findAll(),
        this.customerRepository.findAll(),
        this.saleRepository.findAll(),
      ]);

      const metrics = this.analyticsService.aggregate({ sales, products, customers });
      const prompt = this.buildPrompt(metrics);

      const jsonSchema = {
        type: 'object',
        properties: {
          summary: {
            type: 'string',
            description: 'Ringkasan harian performa operasional toko (maks 3 kalimat).',
          },
          risks: {
            type: 'array',
            items: { type: 'string' },
            description: 'Daftar risiko operasional berdasarkan metrik aktual.',
          },
          opportunities: {
            type: 'array',
            items: { type: 'string' },
            description: 'Daftar peluang peningkatan omset atau efisiensi stok.',
          },
          actionItems: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                targetType: {
                  type: 'string',
                  enum: ['PRODUCT', 'CUSTOMER', 'INVENTORY', 'OTHER'],
                },
                targetName: {
                  type: 'string',
                  description: 'Nama produk atau pelanggan persis sesuai data input.',
                },
                action: { type: 'string', description: 'Aksi konkret untuk pemilik toko.' },
                reason: { type: 'string', description: 'Alasan berbasis data.' },
                whatsappMessage: {
                  type: 'string',
                  description: 'Draf pesan WhatsApp opsional bila targetType adalah CUSTOMER.',
                },
              },
              required: ['targetType', 'targetName', 'action', 'reason', 'whatsappMessage'],
              additionalProperties: false,
            },
          },
        },
        required: ['summary', 'risks', 'opportunities', 'actionItems'],
        additionalProperties: false,
      };

      const validProductNames = new Set(products.map((p) => p.name.toLowerCase()));
      const validCustomerNames = new Set(customers.map((c) => c.name.toLowerCase()));

      let attempt = 0;
      while (attempt < 2) {
        try {
          const aiResponseText = await this.aiProvider.generateInsight(prompt, jsonSchema);
          const rawParsed: unknown = JSON.parse(aiResponseText);
          const normalized = normalizeInsightPayload(rawParsed, {
            generatedAt: new Date(),
            source: 'openai',
          });
          const validated = canonicalInsightSchema.parse(normalized);

          // Grounding check: downgrade hallucinated entity targets to OTHER if not present in DB
          const groundedItems: InsightActionItem[] = validated.actionItems.map((item) => {
            const lower = item.targetName.toLowerCase();
            if (
              (item.targetType === 'PRODUCT' || item.targetType === 'INVENTORY') &&
              validProductNames.size > 0 &&
              !validProductNames.has(lower)
            ) {
              return { ...item, targetType: 'OTHER' };
            }
            if (
              item.targetType === 'CUSTOMER' &&
              validCustomerNames.size > 0 &&
              !validCustomerNames.has(lower)
            ) {
              return { ...item, targetType: 'OTHER' };
            }
            return item;
          });

          const finalPayload: InsightPayload = {
            ...validated,
            actionItems: groundedItems,
            generatedAt: new Date().toISOString(),
            isStale: false,
            source: 'openai',
          };

          await this.insightRepository.save(companyId, finalPayload, 'DAILY_BRIEF', {
            modelUsed: 'gpt-4o-mini',
          });

          return finalPayload;
        } catch (err) {
          attempt++;
          const errMsg = err instanceof Error ? err.message : String(err);
          this.logger.warn(`AI generation attempt ${attempt} failed: ${errMsg}.`);
          if (attempt >= 2) {
            throw err;
          }
        }
      }

      throw new Error('AI generation failed after retries');
    });
  }
}
