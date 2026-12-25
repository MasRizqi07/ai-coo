import {
  Injectable,
  Inject,
  HttpException,
  HttpStatus,
  OnModuleDestroy,
  Optional,
} from '@nestjs/common';
import { Logger } from '@ai-coo/logger';
import { z } from 'zod';
import Redis from 'ioredis';
import { ConfigService } from '@nestjs/config';
import {
  ActionExecutionStatus,
  FastMovingProductStat,
  InsightActionItem,
  InsightPayload,
} from '@ai-coo/shared-types';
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
import { PrismaService } from '../../../../common/prisma/prisma.service';
import { getRecentWibDates, toWibDateString } from '../../../../common/utils/wib-date.util';
import { normalizeInsightPayload } from '../../infrastructure/persistence/prisma-insight.repository';

const actionItemSchema = z.object({
  targetType: z.enum(['PRODUCT', 'CUSTOMER', 'INVENTORY', 'OTHER']),
  targetName: z.string(),
  action: z.string(),
  reason: z.string(),
  whatsappMessage: z.string().nullable().optional(),
});

const canonicalInsightSchema = z.object({
  summary: z.string(),
  risks: z.array(z.string()),
  opportunities: z.array(z.string()),
  actionItems: z.array(actionItemSchema),
});

@Injectable()
export class GenerateInsightsUseCase implements OnModuleDestroy {
  private readonly logger = new Logger({ service: 'GenerateInsightsUseCase' });
  private readonly redis: Redis;
  private readonly manualCooldowns = new Map<string, number>();
  private readonly dailyQuotaCounts = new Map<string, number>();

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
    @Optional() private readonly prisma?: PrismaService,
  ) {
    const host = this.configService.get<string>('REDIS_HOST') || '127.0.0.1';
    const port = Number(this.configService.get<number>('REDIS_PORT')) || 6379;
    this.redis = new Redis({
      host,
      port,
      lazyConnect: true,
      connectTimeout: 1000,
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

  onModuleDestroy() {
    if (typeof this.redis.disconnect === 'function') {
      this.redis.disconnect();
    }
  }

  private async ensureRedisReady(): Promise<boolean> {
    if (this.redis.status === 'ready') return true;
    if (this.redis.status === 'wait' && typeof this.redis.connect === 'function') {
      try {
        await this.redis.connect();
        return (this.redis.status as string) === 'ready';
      } catch {
        return false;
      }
    }
    return false;
  }

  async getLatest(companyId: string): Promise<InsightPayload> {
    const cacheKey = `insight:latest:${companyId}`;

    try {
      if (await this.ensureRedisReady()) {
        const cached = await this.redis.get(cacheKey);
        if (cached) {
          return normalizeInsightPayload(JSON.parse(cached), { source: 'cache' });
        }
      }
    } catch {
      // Fall through to DB
    }

    const dbInsight = await this.insightRepository.findLatest(companyId);
    if (dbInsight) {
      try {
        if (await this.ensureRedisReady()) {
          await this.redis.setex(cacheKey, 24 * 60 * 60, JSON.stringify(dbInsight));
        }
      } catch {
        // Non-blocking cache warm
      }
      return { ...dbInsight, source: 'database', isStale: false };
    }

    return this.buildDeterministicBrief(companyId);
  }

  async generateManual(companyId: string): Promise<InsightPayload> {
    const cooldownSeconds = 30;
    const dailyMax = 10;
    const todayWib = toWibDateString(new Date());

    if (await this.ensureRedisReady()) {
      const cooldownKey = `insight:cooldown:${companyId}`;
      const acquired = await this.redis.set(cooldownKey, '1', 'EX', cooldownSeconds, 'NX');
      if (!acquired) {
        const ttl = await this.redis.ttl(cooldownKey);
        throw new HttpException(
          `Harap tunggu ${Math.max(1, ttl)} detik sebelum memicu analisis AI baru.`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      const quotaKey = `insight:quota:${companyId}:${todayWib}`;
      const used = await this.redis.incr(quotaKey);
      if (used === 1) {
        await this.redis.expire(quotaKey, 24 * 60 * 60);
      }
      if (used > dailyMax) {
        throw new HttpException(
          `Batas harian analisis manual (${dailyMax}x/hari) telah tercapai. Briefing otomatis tetap berjalan besok pukul 06:00 WIB.`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    } else {
      const now = Date.now();
      const lastTriggered = this.manualCooldowns.get(companyId) || 0;
      if (now - lastTriggered < cooldownSeconds * 1000) {
        const waitSeconds = Math.ceil((cooldownSeconds * 1000 - (now - lastTriggered)) / 1000);
        throw new HttpException(
          `Harap tunggu ${waitSeconds} detik sebelum memicu analisis AI baru.`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
      const quotaKey = `${companyId}:${todayWib}`;
      const used = (this.dailyQuotaCounts.get(quotaKey) || 0) + 1;
      if (used > dailyMax) {
        throw new HttpException(
          `Batas harian analisis manual (${dailyMax}x/hari) telah tercapai.`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
      this.manualCooldowns.set(companyId, now);
      this.dailyQuotaCounts.set(quotaKey, used);
    }

    return this.execute(companyId);
  }

  async getHistory(companyId: string, limit = 14): Promise<InsightPayload[]> {
    if (this.insightRepository.findHistory) {
      return this.insightRepository.findHistory(companyId, limit);
    }
    const latest = await this.insightRepository.findLatest(companyId);
    return latest ? [latest] : [];
  }

  async updateActionStatus(
    companyId: string,
    insightId: string,
    actionIndex: number,
    status: ActionExecutionStatus,
    actorUserId?: string,
    notes?: string,
  ) {
    if (!this.insightRepository.updateActionStatus) {
      throw new HttpException(
        'Repository does not support action updates',
        HttpStatus.NOT_IMPLEMENTED,
      );
    }
    const result = await this.insightRepository.updateActionStatus(
      companyId,
      insightId,
      actionIndex,
      status,
      actorUserId,
      notes,
    );

    // Invalidate Redis latest cache so next GET reflects persisted execution state
    try {
      if (await this.ensureRedisReady()) {
        await this.redis.del(`insight:latest:${companyId}`);
      }
    } catch {
      // Non-blocking
    }

    return result;
  }

  async getProductVelocity(companyId: string): Promise<FastMovingProductStat[]> {
    // Prefer pre-aggregated CQRS ProductVelocityDaily projection over full sale scans
    if (this.prisma && typeof this.prisma.withTenantTransaction === 'function') {
      const recent30Wib = getRecentWibDates(30, new Date());
      const projected = await this.prisma.withTenantTransaction(companyId, async (tx) => {
        const rows = await tx.productVelocityDaily.groupBy({
          by: ['productId'],
          where: { companyId, businessDateWib: { in: recent30Wib } },
          _sum: { unitsSold: true, revenue: true },
          orderBy: { _sum: { unitsSold: 'desc' } },
          take: 8,
        });

        if (rows.length === 0) return [];

        const productIds = rows.map((r) => r.productId);
        const products = await tx.product.findMany({
          where: { companyId, id: { in: productIds }, deletedAt: null },
          select: { id: true, name: true, stockQuantity: true },
        });
        const prodMap = new Map(products.map((p) => [p.id, p]));

        return rows
          .filter((r) => (r._sum.unitsSold || 0) > 0 && prodMap.has(r.productId))
          .map((r) => {
            const p = prodMap.get(r.productId)!;
            const unitsSold = r._sum.unitsSold || 0;
            const dailyVelocity = unitsSold / 30;
            return {
              productId: r.productId,
              name: p.name,
              unitsSold,
              revenue: Number(r._sum.revenue || 0),
              stockQuantity: p.stockQuantity,
              daysOfStockLeft:
                dailyVelocity > 0 ? Math.max(0, Math.round(p.stockQuantity / dailyVelocity)) : null,
            };
          });
      });

      if (projected.length > 0) {
        return projected;
      }
    }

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
   * Worker entry point that rethrows on provider failure so BullMQ backoff retries execute.
   */
  async executeForWorker(companyId: string): Promise<InsightPayload> {
    const insight = await this.generateFresh(companyId);
    try {
      if (await this.ensureRedisReady()) {
        await this.redis.setex(
          `insight:latest:${companyId}`,
          24 * 60 * 60,
          JSON.stringify(insight),
        );
      }
    } catch {
      // Non-blocking cache write
    }
    return insight;
  }

  async execute(companyId: string): Promise<InsightPayload> {
    const cacheKey = `insight:latest:${companyId}`;

    try {
      const insight = await this.generateFresh(companyId);

      try {
        if (await this.ensureRedisReady()) {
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

      try {
        if (await this.ensureRedisReady()) {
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

      const dbInsight = await this.insightRepository.findLatest(companyId);
      if (dbInsight) {
        return { ...dbInsight, isStale: true, source: 'database' };
      }

      const deterministic = await this.buildDeterministicBrief(companyId);
      let savedId: string | void = undefined;
      try {
        savedId = await this.insightRepository.save(companyId, deterministic, 'DAILY_BRIEF', {
          modelUsed: 'deterministic-rules-v1',
        });
      } catch (saveErr) {
        this.logger.warn(
          `Failed to persist deterministic fallback brief: ${saveErr instanceof Error ? saveErr.message : String(saveErr)}`,
        );
      }

      const persisted: InsightPayload = {
        ...deterministic,
        id: typeof savedId === 'string' ? savedId : deterministic.id,
        modelUsed: 'deterministic-rules-v1',
        isStale: true,
      };

      try {
        if (await this.ensureRedisReady()) {
          await this.redis.setex(cacheKey, 24 * 60 * 60, JSON.stringify(persisted));
        }
      } catch {
        // Non-blocking cache write
      }

      return persisted;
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
            'Selamat datang di AI COO. Catat produk dan transaksi kasir pertama Anda agar briefing operasional harian disusun dari data aktual toko.',
          risks: ['Belum ada data transaksi yang cukup untuk menyusun analisis risiko saat ini.'],
          opportunities: [
            'Mulai catat penjualan di Kasir POS dan daftarkan pelanggan tetap di CRM untuk pelacakan retensi otomatis.',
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
          targetId: firstLow.id,
          targetName: firstLow.name,
          action: `Restock ${firstLow.name} sebelum jam ramai.`,
          reason: `Sisa stok saat ini ${firstLow.stockQuantity} unit, berisiko kehabisan.`,
          executionStatus: ActionExecutionStatus.PENDING,
        });
      }

      if (metrics.atRiskCustomers.length > 0) {
        const firstRisk = metrics.atRiskCustomers[0];
        risks.push(
          `${metrics.atRiskCustomers.length} pelanggan belum bertransaksi lagi lebih dari 14 hari (termasuk ${firstRisk.name}).`,
        );
        actionItems.push({
          targetType: 'CUSTOMER',
          targetId: firstRisk.id ?? null,
          targetName: firstRisk.name,
          action: `Kirim pesan sapaan WhatsApp ke ${firstRisk.name}.`,
          reason: `Sudah ${firstRisk.daysSinceLastPurchase} hari sejak transaksi terakhir.`,
          whatsappMessage: `Halo Kak ${firstRisk.name}, sudah lama tidak mampir ke toko kami. Yuk berkunjung lagi hari ini.`,
          executionStatus: ActionExecutionStatus.PENDING,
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
          `${metrics.topCustomer.name} adalah pelanggan dengan belanja tertinggi sebesar Rp ${metrics.topCustomer.totalSpent.toLocaleString('id-ID')}. Berikan penawaran khusus pelanggan setia.`,
        );
      }

      if (risks.length === 0) {
        risks.push('Tidak ada peringatan stok kritis atau churn pelanggan yang mendesak saat ini.');
      }
      if (opportunities.length === 0) {
        opportunities.push(
          'Lengkapi harga modal (HPP) produk dan catat pengeluaran harian agar estimasi laba bersih tercatat akurat.',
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

  private buildPrompt(
    metrics: AggregatedMetrics,
    companyContext?: { name: string; businessType: string } | null,
  ): string {
    const storeHeader = companyContext
      ? `Profil Toko: ${companyContext.name} (Kategori: ${companyContext.businessType})`
      : 'Profil Toko: UMKM Indonesia';

    return `
Anda adalah asisten Chief Operating Officer (COO) untuk UMKM di Indonesia.
${storeHeader}
Analisis metrik terverifikasi berikut untuk menyusun briefing harian, risiko, peluang, dan rencana tindakan konkret dalam Bahasa Indonesia.

Metrik Terverifikasi:
1. Tren Pendapatan (7 hari WIB terakhir vs 7 hari sebelumnya):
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
- JANGAN mengarang nama pelanggan, nama produk, atau angka keuangan di luar data di atas.
- Tulis dalam Bahasa Indonesia yang ringkas, taktis, tanpa karakter em dash, dan langsung bisa dieksekusi pemilik toko.
- Isi whatsappMessage hanya jika targetType adalah CUSTOMER; isi null untuk targetType lainnya.
`;
  }

  private async generateFresh(companyId: string): Promise<InsightPayload> {
    return TenantContext.run(companyId, async () => {
      const [products, customers, sales, companyContext] = await Promise.all([
        this.productRepository.findAll(),
        this.customerRepository.findAll(),
        this.saleRepository.findAll(),
        this.prisma && typeof this.prisma.withTenantTransaction === 'function'
          ? this.prisma
              .withTenantTransaction(companyId, (tx) =>
                tx.company.findUnique({
                  where: { id: companyId },
                  select: { name: true, businessType: true },
                }),
              )
              .catch(() => null)
          : Promise.resolve(null),
      ]);

      const metrics = this.analyticsService.aggregate({ sales, products, customers });
      const prompt = this.buildPrompt(metrics, companyContext);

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
                  type: ['string', 'null'],
                  description: 'Draf pesan WhatsApp bila targetType CUSTOMER, selain itu null.',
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

      const productByName = new Map(products.map((p) => [p.name.toLowerCase(), p.id]));
      const customerByName = new Map(customers.map((c) => [c.name.toLowerCase(), c.id]));

      let attempt = 0;
      while (attempt < 2) {
        try {
          const providerOut = await this.aiProvider.generateInsight(prompt, jsonSchema);
          const aiResponseText =
            typeof providerOut === 'string' ? providerOut : providerOut.content;
          const modelUsed = typeof providerOut === 'string' ? 'gpt-4o-mini' : providerOut.modelUsed;
          const promptTokens =
            typeof providerOut === 'string' ? null : (providerOut.promptTokens ?? null);
          const completionTokens =
            typeof providerOut === 'string' ? null : (providerOut.completionTokens ?? null);

          const rawParsed: unknown = JSON.parse(aiResponseText);
          const normalized = normalizeInsightPayload(rawParsed, {
            generatedAt: new Date(),
            source: 'openai',
            modelUsed,
            promptTokens,
            completionTokens,
          });
          const validated = canonicalInsightSchema.parse(normalized);

          const groundedItems: InsightActionItem[] = validated.actionItems.map((item) => {
            const lower = item.targetName.toLowerCase();
            if (item.targetType === 'PRODUCT' || item.targetType === 'INVENTORY') {
              const matchedProductId = productByName.get(lower);
              if (productByName.size > 0 && !matchedProductId) {
                return {
                  ...item,
                  targetType: 'OTHER',
                  targetId: null,
                  executionStatus: ActionExecutionStatus.PENDING,
                };
              }
              return {
                ...item,
                targetId: matchedProductId ?? null,
                executionStatus: ActionExecutionStatus.PENDING,
              };
            }
            if (item.targetType === 'CUSTOMER') {
              const matchedCustomerId = customerByName.get(lower);
              if (customerByName.size > 0 && !matchedCustomerId) {
                return {
                  ...item,
                  targetType: 'OTHER',
                  targetId: null,
                  executionStatus: ActionExecutionStatus.PENDING,
                };
              }
              return {
                ...item,
                targetId: matchedCustomerId ?? null,
                executionStatus: ActionExecutionStatus.PENDING,
              };
            }
            return {
              ...item,
              targetId: null,
              executionStatus: ActionExecutionStatus.PENDING,
            };
          });

          const finalPayload: InsightPayload = {
            ...validated,
            actionItems: groundedItems,
            generatedAt: new Date().toISOString(),
            isStale: false,
            source: 'openai',
            modelUsed,
            promptTokens,
            completionTokens,
          };

          const savedId = await this.insightRepository.save(
            companyId,
            finalPayload,
            'DAILY_BRIEF',
            {
              modelUsed,
              promptTokens,
              completionTokens,
            },
          );

          return {
            ...finalPayload,
            id: typeof savedId === 'string' ? savedId : finalPayload.id,
          };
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
