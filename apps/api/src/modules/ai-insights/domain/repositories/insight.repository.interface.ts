import { ActionExecutionStatus, InsightPayload } from '@ai-coo/shared-types';

export interface InsightMetadata {
  modelUsed?: string;
  promptTokens?: number | null;
  completionTokens?: number | null;
}

export interface IInsightRepository {
  save(
    companyId: string,
    payload: InsightPayload,
    type: string,
    metadata?: InsightMetadata,
  ): Promise<string | void>;
  findLatest(companyId: string): Promise<InsightPayload | null>;
  findHistory?(companyId: string, limit?: number): Promise<InsightPayload[]>;
  updateActionStatus?(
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
  }>;
}

export const INSIGHT_REPOSITORY = Symbol('INSIGHT_REPOSITORY');
