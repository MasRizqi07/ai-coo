import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Logger } from '@ai-coo/logger';
import { OpenAI } from 'openai';
import { AIProviderResult, IAIProvider } from '../../domain/services/ai-provider.interface';

@Injectable()
export class OpenAiProvider implements IAIProvider {
  private readonly openai: OpenAI | null;
  private readonly apiKey: string | null;
  private readonly logger = new Logger({ service: 'OpenAiProvider' });

  constructor(private readonly configService: ConfigService) {
    const rawKey = this.configService.get<string>('OPENAI_API_KEY')?.trim() || '';
    const isUsable =
      rawKey.length > 10 && !rawKey.includes('your-openai-api-key') && !rawKey.includes('fake-key');
    this.apiKey = isUsable ? rawKey : null;
    this.openai = isUsable ? new OpenAI({ apiKey: rawKey, timeout: 15000 }) : null;
  }

  async generateInsight(
    prompt: string,
    schema?: Record<string, unknown>,
  ): Promise<AIProviderResult> {
    if (!this.openai || !this.apiKey) {
      throw new Error('OPENAI_API_KEY belum dikonfigurasi; melewati pemanggilan LLM.');
    }

    const response = await this.openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content:
            'Anda adalah asisten Chief Operating Officer untuk UMKM Indonesia. Analisis metrik harian dan susun insight operasional JSON dalam Bahasa Indonesia tanpa em dash. Dilarang mengarang nama produk, nama pelanggan, atau angka baru di luar data input.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      response_format: schema
        ? {
            type: 'json_schema',
            json_schema: {
              name: 'ai_insight',
              strict: true,
              schema,
            },
          }
        : { type: 'json_object' },
    });

    const promptTokens = response.usage?.prompt_tokens ?? null;
    const completionTokens = response.usage?.completion_tokens ?? null;

    if (response.usage) {
      this.logger.info('OpenAI insight completion usage', {
        model: response.model,
        promptTokens,
        completionTokens,
      });
    }

    return {
      content: response.choices[0]?.message?.content || '',
      modelUsed: response.model || 'gpt-4o-mini',
      promptTokens,
      completionTokens,
    };
  }
}
