import { Controller, Get, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import Redis from 'ioredis';
import { HealthStatusResponse } from '@ai-coo/shared-types';
import { Public } from '../../common/decorators/public.decorator';
import { PrismaService } from '../../common/prisma/prisma.service';

@ApiTags('Health')
@Public()
@Controller('health')
export class HealthController {
  constructor(
    @Optional() private readonly prisma?: PrismaService,
    @Optional() private readonly configService?: ConfigService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Real-time health check for API, PostgreSQL, and Redis' })
  async check(): Promise<HealthStatusResponse> {
    const startedAt = Date.now();

    let dbStatus: 'up' | 'down' = 'up';
    let dbLatencyMs = 0;

    if (this.prisma) {
      const dbStart = Date.now();
      try {
        await this.prisma.$queryRaw`SELECT 1`;
        dbLatencyMs = Date.now() - dbStart;
      } catch {
        dbStatus = 'down';
        dbLatencyMs = Date.now() - dbStart;
      }
    }

    let redisStatus: 'up' | 'down' | 'disabled' = 'disabled';
    const redisHost = this.configService?.get<string>('REDIS_HOST');
    if (redisHost) {
      const redisPort = Number(this.configService?.get('REDIS_PORT')) || 6379;
      const client = new Redis({
        host: redisHost,
        port: redisPort,
        lazyConnect: true,
        connectTimeout: 800,
        maxRetriesPerRequest: 0,
        enableOfflineQueue: false,
        retryStrategy: () => null,
      });
      client.on('error', () => {
        // Handled cleanly by try/catch below
      });
      try {
        await client.connect();
        await client.ping();
        redisStatus = 'up';
      } catch {
        redisStatus = 'down';
      } finally {
        client.disconnect();
      }
    }

    const overallStatus: 'ok' | 'degraded' = dbStatus === 'up' ? 'ok' : 'degraded';

    return {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      latencyMs: Date.now() - startedAt,
      services: {
        database: { status: dbStatus, latencyMs: dbLatencyMs },
        redis: { status: redisStatus },
      },
    };
  }
}
