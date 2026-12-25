import { Injectable } from '@nestjs/common';
import { InsightType, Prisma } from '@ai-coo/database';
import { InsightActionItem, InsightPayload } from '@ai-coo/shared-types';
import { PrismaService } from '../../../../common/prisma/prisma.service';
import {
  IInsightRepository,
  InsightMetadata,
} from '../../domain/repositories/insight.repository.interface';

interface LegacyActionItem {
  target_type?: string;
  target_name?: string;
  targetType?: string;
  targetName?: string;
  action: string;
  reason: string;
  whatsapp_message?: string;
  whatsappMessage?: string;
}

interface RawInsightJson {
  summary?: string;
  risks?: string[];
  opportunities?: string[];
  actionItems?: LegacyActionItem[];
  action_items?: LegacyActionItem[];
}

export function normalizeInsightPayload(
  raw: unknown,
  meta?: { id?: string; generatedAt?: Date | string; source?: InsightPayload['source'] },
): InsightPayload {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as RawInsightJson;
  const rawItems = Array.isArray(obj.actionItems)
    ? obj.actionItems
    : Array.isArray(obj.action_items)
      ? obj.action_items
      : [];

  const actionItems: InsightActionItem[] = rawItems.map((item) => {
    const rawType = (item.targetType || item.target_type || 'OTHER').toUpperCase();
    const targetType =
      rawType === 'CUSTOMER' || rawType === 'PRODUCT' || rawType === 'INVENTORY'
        ? rawType
        : 'OTHER';

    return {
      targetType,
      targetName: item.targetName || item.target_name || 'Operasional',
      action: item.action || '',
      reason: item.reason || '',
      whatsappMessage: item.whatsappMessage || item.whatsapp_message,
    };
  });

  return {
    id: meta?.id,
    summary: obj.summary || '',
    risks: Array.isArray(obj.risks) ? obj.risks : [],
    opportunities: Array.isArray(obj.opportunities) ? obj.opportunities : [],
    actionItems,
    generatedAt:
      meta?.generatedAt instanceof Date
        ? meta.generatedAt.toISOString()
        : typeof meta?.generatedAt === 'string'
          ? meta.generatedAt
          : undefined,
    source: meta?.source,
  };
}

@Injectable()
export class PrismaInsightRepository implements IInsightRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save(
    companyId: string,
    payload: InsightPayload,
    type: string,
    metadata?: InsightMetadata,
  ): Promise<void> {
    await this.prisma.insight.create({
      data: {
        companyId,
        type: type as InsightType,
        content: payload as unknown as Prisma.InputJsonValue,
        modelUsed: metadata?.modelUsed ?? null,
        promptTokens: metadata?.promptTokens ?? null,
        completionTokens: metadata?.completionTokens ?? null,
      },
    });
  }

  async findLatest(companyId: string): Promise<InsightPayload | null> {
    const record = await this.prisma.insight.findFirst({
      where: { companyId },
      orderBy: { generatedAt: 'desc' },
    });
    if (!record) return null;
    return normalizeInsightPayload(record.content, {
      id: record.id,
      generatedAt: record.generatedAt,
      source: 'database',
    });
  }

  async findHistory(companyId: string, limit = 14): Promise<InsightPayload[]> {
    const records = await this.prisma.insight.findMany({
      where: { companyId },
      orderBy: { generatedAt: 'desc' },
      take: Math.max(1, Math.min(limit, 30)),
    });

    return records.map((record) =>
      normalizeInsightPayload(record.content, {
        id: record.id,
        generatedAt: record.generatedAt,
        source: 'database',
      }),
    );
  }
}
