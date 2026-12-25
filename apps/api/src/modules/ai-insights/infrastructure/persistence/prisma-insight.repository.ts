import { Injectable, NotFoundException } from '@nestjs/common';
import { InsightType, Prisma } from '@ai-coo/database';
import { ActionExecutionStatus, InsightActionItem, InsightPayload } from '@ai-coo/shared-types';
import { PrismaService } from '../../../../common/prisma/prisma.service';
import {
  IInsightRepository,
  InsightMetadata,
} from '../../domain/repositories/insight.repository.interface';

interface LegacyActionItem {
  target_type?: string;
  target_name?: string;
  target_id?: string | null;
  targetType?: string;
  targetName?: string;
  targetId?: string | null;
  action: string;
  reason: string;
  whatsapp_message?: string | null;
  whatsappMessage?: string | null;
  executionStatus?: ActionExecutionStatus;
  completedAt?: string | null;
}

interface RawInsightJson {
  summary?: string;
  risks?: string[];
  opportunities?: string[];
  actionItems?: LegacyActionItem[];
  action_items?: LegacyActionItem[];
}

function scrubEmDash(text: string): string {
  return text.replace(/\s*—\s*/g, ', ');
}

export function normalizeInsightPayload(
  raw: unknown,
  meta?: {
    id?: string;
    generatedAt?: Date | string;
    source?: InsightPayload['source'];
    modelUsed?: string | null;
    promptTokens?: number | null;
    completionTokens?: number | null;
    executions?: Array<{
      actionIndex: number;
      status: string;
      completedAt: Date | null;
    }>;
  },
): InsightPayload {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as RawInsightJson;
  const rawItems = Array.isArray(obj.actionItems)
    ? obj.actionItems
    : Array.isArray(obj.action_items)
      ? obj.action_items
      : [];

  const execMap = new Map<number, { status: ActionExecutionStatus; completedAt: string | null }>();
  for (const ex of meta?.executions || []) {
    execMap.set(ex.actionIndex, {
      status: ex.status as unknown as ActionExecutionStatus,
      completedAt: ex.completedAt ? ex.completedAt.toISOString() : null,
    });
  }

  const actionItems: InsightActionItem[] = rawItems.map((item, idx) => {
    const rawType = (item.targetType || item.target_type || 'OTHER').toUpperCase();
    const targetType =
      rawType === 'CUSTOMER' || rawType === 'PRODUCT' || rawType === 'INVENTORY'
        ? rawType
        : 'OTHER';
    const execution = execMap.get(idx);

    return {
      targetType,
      targetId: item.targetId ?? item.target_id ?? null,
      targetName: scrubEmDash(item.targetName || item.target_name || 'Operasional'),
      action: scrubEmDash(item.action || ''),
      reason: scrubEmDash(item.reason || ''),
      whatsappMessage: item.whatsappMessage ?? item.whatsapp_message ?? null,
      executionStatus: execution?.status ?? item.executionStatus ?? ActionExecutionStatus.PENDING,
      completedAt: execution?.completedAt ?? item.completedAt ?? null,
    };
  });

  return {
    id: meta?.id,
    summary: scrubEmDash(obj.summary || ''),
    risks: Array.isArray(obj.risks) ? obj.risks.map((r) => scrubEmDash(String(r))) : [],
    opportunities: Array.isArray(obj.opportunities)
      ? obj.opportunities.map((o) => scrubEmDash(String(o)))
      : [],
    actionItems,
    generatedAt:
      meta?.generatedAt instanceof Date
        ? meta.generatedAt.toISOString()
        : typeof meta?.generatedAt === 'string'
          ? meta.generatedAt
          : undefined,
    source: meta?.source,
    modelUsed: meta?.modelUsed ?? null,
    promptTokens: meta?.promptTokens ?? null,
    completionTokens: meta?.completionTokens ?? null,
  };
}

@Injectable()
export class PrismaInsightRepository implements IInsightRepository {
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

  async save(
    companyId: string,
    payload: InsightPayload,
    type: string,
    metadata?: InsightMetadata,
  ): Promise<string> {
    return this.runTx(companyId, async (tx) => {
      const created = await tx.insight.create({
        data: {
          companyId,
          type: type as InsightType,
          content: payload as unknown as Prisma.InputJsonValue,
          modelUsed: metadata?.modelUsed ?? null,
          promptTokens: metadata?.promptTokens ?? null,
          completionTokens: metadata?.completionTokens ?? null,
        },
        select: { id: true },
      });

      if (payload.actionItems.length > 0 && tx.insightActionExecution?.createMany) {
        await tx.insightActionExecution.createMany({
          data: payload.actionItems.map((_, idx) => ({
            companyId,
            insightId: created.id,
            actionIndex: idx,
            status: 'PENDING',
          })),
          skipDuplicates: true,
        });
      }

      return created.id;
    });
  }

  async findLatest(companyId: string): Promise<InsightPayload | null> {
    return this.runTx(companyId, async (tx) => {
      const record = await tx.insight.findFirst({
        where: { companyId },
        orderBy: { generatedAt: 'desc' },
        include: { actionExecutions: true },
      });
      if (!record) return null;
      return normalizeInsightPayload(record.content, {
        id: record.id,
        generatedAt: record.generatedAt,
        source: 'database',
        modelUsed: record.modelUsed,
        promptTokens: record.promptTokens,
        completionTokens: record.completionTokens,
        executions: record.actionExecutions,
      });
    });
  }

  async findHistory(companyId: string, limit = 14): Promise<InsightPayload[]> {
    return this.runTx(companyId, async (tx) => {
      const records = await tx.insight.findMany({
        where: { companyId },
        orderBy: { generatedAt: 'desc' },
        take: Math.max(1, Math.min(limit, 30)),
        include: { actionExecutions: true },
      });

      return records.map((record) =>
        normalizeInsightPayload(record.content, {
          id: record.id,
          generatedAt: record.generatedAt,
          source: 'database',
          modelUsed: record.modelUsed,
          promptTokens: record.promptTokens,
          completionTokens: record.completionTokens,
          executions: record.actionExecutions,
        }),
      );
    });
  }

  async updateActionStatus(
    companyId: string,
    insightId: string,
    actionIndex: number,
    status: ActionExecutionStatus,
    actorUserId?: string,
    notes?: string,
  ): Promise<{
    insightId: string;
    actionIndex: number;
    status: ActionExecutionStatus;
    completedAt: string | null;
  }> {
    return this.runTx(companyId, async (tx) => {
      const insight = await tx.insight.findFirst({
        where: { id: insightId, companyId },
        select: { id: true },
      });
      if (!insight) {
        throw new NotFoundException('Arsip insight tidak ditemukan.');
      }

      const completedAt = status === ActionExecutionStatus.COMPLETED ? new Date() : null;

      await tx.insightActionExecution.upsert({
        where: { insightId_actionIndex: { insightId, actionIndex } },
        create: {
          companyId,
          insightId,
          actionIndex,
          status,
          completedByUserId: actorUserId ?? null,
          completedAt,
          notes: notes ?? null,
        },
        update: {
          status,
          completedByUserId: actorUserId ?? null,
          completedAt,
          ...(notes !== undefined ? { notes } : {}),
        },
      });

      return {
        insightId,
        actionIndex,
        status,
        completedAt: completedAt ? completedAt.toISOString() : null,
      };
    });
  }
}
