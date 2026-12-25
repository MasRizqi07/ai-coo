import { Injectable, OnApplicationBootstrap, Logger } from '@nestjs/common';
import { Queue } from 'bullmq';
import { InjectQueue } from '@nestjs/bullmq';

@Injectable()
export class AiInsightsScheduler implements OnApplicationBootstrap {
  private readonly logger = new Logger(AiInsightsScheduler.name);
  private hasLoggedRedisWarning = false;

  constructor(
    @InjectQueue('ai-insights')
    private readonly insightsQueue: Queue,
  ) {
    this.insightsQueue.on('error', (err) => {
      if (!this.hasLoggedRedisWarning) {
        this.hasLoggedRedisWarning = true;
        const msg = err instanceof Error ? err.message : String(err || 'Connection refused');
        this.logger.warn(
          `Redis is offline (${msg}). AI Insights queue will reconnect once Redis is online.`,
        );
      }
    });
  }

  async onApplicationBootstrap() {
    this.logger.log('Registering daily repeatable job for AI Insights (06:00 WIB)...');

    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        this.insightsQueue.upsertJobScheduler(
          'daily-ai-insights-wib',
          {
            pattern: '0 6 * * *',
            tz: 'Asia/Jakarta',
          },
          {
            name: 'generate-all-insights',
            data: {},
          },
        ),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('Redis connection timeout')), 2000);
        }),
      ]);

      this.logger.log('Daily AI Insights scheduler registered (06:00 WIB).');
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Redis server is offline (${message}). Background insight scheduler registration skipped.`,
      );
    } finally {
      if (timer) {
        clearTimeout(timer);
      }
    }
  }
}
