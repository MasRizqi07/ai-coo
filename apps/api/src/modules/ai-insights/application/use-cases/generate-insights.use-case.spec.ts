import { GenerateInsightsUseCase } from './generate-insights.use-case';
import { AnalyticsService } from '../services/analytics.service';
import { ConfigService } from '@nestjs/config';
import { IProductRepository } from '../../../products/domain/repositories/product.repository.interface';
import { ICustomerRepository } from '../../../customers/domain/repositories/customer.repository.interface';
import { ISaleRepository } from '../../../sales/domain/repositories/sale.repository.interface';
import { IInsightRepository } from '../../domain/repositories/insight.repository.interface';
import { IAIProvider } from '../../domain/services/ai-provider.interface';

const mockRedisGet = jest.fn().mockResolvedValue(null);
const mockRedisSetex = jest.fn().mockResolvedValue('OK');

jest.mock('ioredis', () => {
  return jest.fn().mockImplementation(() => {
    return {
      status: 'ready',
      get: mockRedisGet,
      setex: mockRedisSetex,
      on: jest.fn(),
    };
  });
});

describe('GenerateInsightsUseCase', () => {
  let useCase: GenerateInsightsUseCase;
  let mockProductRepo: jest.Mocked<IProductRepository>;
  let mockCustomerRepo: jest.Mocked<ICustomerRepository>;
  let mockSaleRepo: jest.Mocked<ISaleRepository>;
  let mockInsightRepo: jest.Mocked<IInsightRepository>;
  let mockAiProvider: jest.Mocked<IAIProvider>;
  let analyticsService: AnalyticsService;
  let mockConfigService: Partial<ConfigService>;

  beforeEach(() => {
    mockRedisGet.mockReset().mockResolvedValue(null);
    mockRedisSetex.mockReset().mockResolvedValue('OK');

    mockProductRepo = {
      findAll: jest.fn().mockResolvedValue([]),
      findById: jest.fn(),
      save: jest.fn(),
      delete: jest.fn(),
    };
    mockCustomerRepo = {
      findAll: jest.fn().mockResolvedValue([]),
      findById: jest.fn(),
      save: jest.fn(),
      delete: jest.fn(),
    };
    mockSaleRepo = {
      findAll: jest.fn().mockResolvedValue([]),
      findById: jest.fn(),
      save: jest.fn(),
      voidSale: jest.fn(),
      settleKasbon: jest.fn(),
    };
    mockInsightRepo = {
      save: jest.fn().mockResolvedValue(undefined),
      findLatest: jest.fn().mockResolvedValue(null),
      findHistory: jest.fn().mockResolvedValue([]),
    };
    mockAiProvider = {
      generateInsight: jest.fn(),
    };
    analyticsService = new AnalyticsService();
    mockConfigService = {
      get: jest.fn((key: string) => {
        if (key === 'REDIS_HOST') return 'localhost';
        if (key === 'REDIS_PORT') return 6379;
        return undefined;
      }) as never,
    };

    useCase = new GenerateInsightsUseCase(
      mockProductRepo,
      mockCustomerRepo,
      mockSaleRepo,
      mockInsightRepo,
      mockAiProvider,
      analyticsService,
      mockConfigService as ConfigService,
    );
  });

  it('getLatest() should return cached insight without calling OpenAI', async () => {
    mockRedisGet.mockResolvedValue(
      JSON.stringify({
        summary: 'Dari Redis Cache',
        risks: [],
        opportunities: [],
        actionItems: [],
      }),
    );

    const result = await useCase.getLatest('company-123');

    expect(result.summary).toBe('Dari Redis Cache');
    expect(result.source).toBe('cache');
    expect(mockAiProvider.generateInsight).not.toHaveBeenCalled();
  });

  it('getLatest() should return deterministic brief without calling OpenAI when cache & DB empty', async () => {
    const result = await useCase.getLatest('company-123');

    expect(result.source).toBe('deterministic');
    expect(result.actionItems).toEqual([]);
    expect(mockAiProvider.generateInsight).not.toHaveBeenCalled();
  });

  it('execute() should generate fresh camelCase insights and save to repository', async () => {
    const mockAiOutput = JSON.stringify({
      summary: 'Bisnis Anda berjalan dengan baik.',
      risks: ['Stok beberapa barang mulai menipis.'],
      opportunities: ['Promosikan produk terlaris.'],
      actionItems: [
        {
          targetType: 'PRODUCT',
          targetName: 'Kopi Susu',
          action: 'Restock',
          reason: 'Stok tipis',
          whatsappMessage: '',
        },
      ],
    });

    mockAiProvider.generateInsight.mockResolvedValue(mockAiOutput);

    const result = await useCase.execute('company-123');

    expect(result.summary).toBe('Bisnis Anda berjalan dengan baik.');
    expect(result.actionItems).toHaveLength(1);
    expect(result.actionItems[0].targetName).toBe('Kopi Susu');
    expect(mockInsightRepo.save).toHaveBeenCalledWith(
      'company-123',
      expect.objectContaining({ summary: 'Bisnis Anda berjalan dengan baik.' }),
      'DAILY_BRIEF',
      expect.objectContaining({ modelUsed: 'gpt-4o-mini' }),
    );
  });

  it('execute() should fallback to deterministic brief with isStale=true on OpenAI failure', async () => {
    mockAiProvider.generateInsight.mockRejectedValue(new Error('OpenAI API Error'));

    const result = await useCase.execute('company-123');

    expect(result.summary).toContain('Selamat datang di AI COO');
    expect(result.isStale).toBe(true);
  });
});
