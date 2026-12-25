export interface AIProviderResult {
  content: string;
  modelUsed: string;
  promptTokens?: number | null;
  completionTokens?: number | null;
}

export interface IAIProvider {
  generateInsight(
    prompt: string,
    schema?: Record<string, unknown>,
  ): Promise<string | AIProviderResult>;
}

export const AI_PROVIDER = Symbol('AI_PROVIDER');
