import { Processor, WorkerHost, InjectQueue } from '@nestjs/bullmq';
import { Job, Queue } from 'bullmq';
import { Logger, OnApplicationBootstrap } from '@nestjs/common';
import { GenerateInsightsUseCase } from '../../application/use-cases/generate-insights.use-case';
import { PrismaService } from '../../../../common/prisma/prisma.service';

interface CompanyInsightJobData {
  companyId: string;
  companyName?: string;
}

@Processor('ai-insights', { concurrency: 5 })
export class AiInsightsProcessor extends WorkerHost implements OnApplicationBootstrap {
  private readonly logger = new Logger(AiInsightsProcessor.name);
  private hasLoggedRedisWarning = false;

  constructor(
    private readonly generateInsightsUseCase: GenerateInsightsUseCase,
    private readonly prisma: PrismaService,
    @InjectQueue('ai-insights')
    private readonly insightsQueue: Queue,
  ) {
    super();
  }

  onApplicationBootstrap() {
    try {
      this.worker.on('error', (err) => {
        if (!this.hasLoggedRedisWarning) {
          this.hasLoggedRedisWarning = true;
          const msg = err instanceof Error ? err.message : String(err || 'Connection refused');
          this.logger.warn(
            `Redis is offline (${msg}). AI Insights background worker paused until Redis is online.`,
          );
        }
      });
    } catch {
      // Worker not initialized
    }
  }

  async process(job: Job<CompanyInsightJobData, unknown, string>): Promise<void> {
    if (job.name === 'generate-all-insights') {
      this.logger.log('Fanning out daily AI Insights jobs for all companies...');
      const companies = await this.prisma.company.findMany({
        select: { id: true, name: true },
      });

      if (companies.length === 0) {
        return;
      }

      await this.insightsQueue.addBulk(
        companies.map((company) => ({
          name: 'generate-company-insight',
          data: { companyId: company.id, companyName: company.name },
          opts: {
            attempts: 3,
            backoff: { type: 'exponential', delay: 5000 },
            removeOnComplete: 100,
            removeOnFail: 200,
          },
        })),
      );

      this.logger.log(`Enqueued ${companies.length} per-tenant AI insight jobs.`);
      return;
    }

    if (job.name === 'generate-company-insight' && job.data?.companyId) {
      this.logger.log(
        `Generating insight for company: ${job.data.companyName || job.data.companyId}`,
      );
      // Rethrows transient errors so BullMQ exponential backoff retries actually run
      await this.generateInsightsUseCase.executeForWorker(job.data.companyId);
    }
  }
}
