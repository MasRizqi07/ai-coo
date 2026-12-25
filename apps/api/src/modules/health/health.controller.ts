import {
  Controller,
  Get,
  HttpException,
  HttpStatus,
  OnModuleDestroy,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import Redis from 'ioredis';
import { HealthStatusResponse } from '@ai-coo/shared-types';
import { Public } from '../../common/decorators/public.decorator';
import { PrismaService } from '../../common/prisma/prisma.service';

@ApiTags('Health')
@Public()
@Controller('health')
export class HealthController implements OnModuleDestroy {
  private redisClient: Redis | null = null;

  constructor(
    @Optional() private readonly prisma?: PrismaService,
    @Optional() private readonly configService?: ConfigService,
  ) {
    const redisHost = this.configService?.get<string>('REDIS_HOST');
    if (redisHost) {
      const redisPort = Number(this.configService?.get('REDIS_PORT')) || 6379;
      this.redisClient = new Redis({
        host: redisHost,
        port: redisPort,
        lazyConnect: true,
        connectTimeout: 800,
        maxRetriesPerRequest: 0,
        enableOfflineQueue: false,
        retryStrategy: () => null,
      });
      this.redisClient.on('error', () => {
        // Error state is reported cleanly in check()
      });
    }
  }

  onModuleDestroy() {
    if (this.redisClient) {
      this.redisClient.disconnect();
      this.redisClient = null;
    }
  }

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
    if (this.redisClient) {
      try {
        if (this.redisClient.status === 'wait' || this.redisClient.status === 'end') {
          await this.redisClient.connect();
        }
        await this.redisClient.ping();
        redisStatus = 'up';
      } catch {
        redisStatus = 'down';
      }
    }

    const overallStatus: 'ok' | 'degraded' =
      dbStatus === 'up' && redisStatus !== 'down' ? 'ok' : 'degraded';

    const payload: HealthStatusResponse = {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      latencyMs: Date.now() - startedAt,
      services: {
        database: { status: dbStatus, latencyMs: dbLatencyMs },
        redis: { status: redisStatus },
      },
    };

    if (dbStatus === 'down') {
      throw new HttpException(payload, HttpStatus.SERVICE_UNAVAILABLE);
    }

    return payload;
  }
}
