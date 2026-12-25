import { InsightPayload } from '@ai-coo/shared-types';

export interface InsightMetadata {
  modelUsed?: string;
  promptTokens?: number;
  completionTokens?: number;
}

export interface IInsightRepository {
  save(
    companyId: string,
    payload: InsightPayload,
    type: string,
    metadata?: InsightMetadata,
  ): Promise<void>;
  findLatest(companyId: string): Promise<InsightPayload | null>;
  findHistory?(companyId: string, limit?: number): Promise<InsightPayload[]>;
}

export const INSIGHT_REPOSITORY = Symbol('INSIGHT_REPOSITORY');
