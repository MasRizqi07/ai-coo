import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import helmet from 'helmet';
import { standardCorsOptions, standardHelmetOptions } from '@ai-coo/security';
import { Logger } from '@ai-coo/logger';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';
import { resolveJwtSecret } from './modules/auth/jwt-auth.guard';

async function bootstrap() {
  const logger = new Logger({ service: 'ApiBootstrap' });
  const app = await NestFactory.create(AppModule);

  const configService = app.get(ConfigService);
  resolveJwtSecret(configService);

  const port = configService.get<number>('API_PORT', 3001);
  const frontendUrl = configService.get<string>('FRONTEND_URL', 'http://localhost:3000');
  const allowedOrigins = configService.get<string>('ALLOWED_ORIGINS')
    ? configService
        .get<string>('ALLOWED_ORIGINS')!
        .split(',')
        .map((o) => o.trim())
    : [frontendUrl];

  app.use((req: Request, res: Response, next: NextFunction) => {
    const incomingId = req.headers['x-correlation-id'];
    const correlationId =
      typeof incomingId === 'string' && incomingId.trim().length > 0
        ? incomingId.trim()
        : randomUUID();
    req.headers['x-correlation-id'] = correlationId;
    res.setHeader('X-Correlation-Id', correlationId);
    next();
  });

  app.use(helmet(standardHelmetOptions));

  app.enableCors({
    ...standardCorsOptions,
    origin: allowedOrigins,
  });

  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new ResponseInterceptor());

  if (configService.get<string>('NODE_ENV') !== 'production') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('AI COO API')
      .setDescription('Platform Operasional & AI Chief Operating Officer untuk UMKM Indonesia')
      .setVersion('2.0.0')
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);
  }

  await app.listen(port);
  logger.info('AI COO API server listening', {
    url: `http://localhost:${port}`,
    swagger:
      configService.get<string>('NODE_ENV') !== 'production'
        ? `http://localhost:${port}/api/docs`
        : null,
  });
}

void bootstrap();
