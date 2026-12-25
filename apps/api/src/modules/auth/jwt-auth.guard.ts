import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../../common/decorators/public.decorator';
import { Request } from 'express';
import { JwtUserPayload } from '../../common/types/authenticated-request.interface';

export function resolveJwtSecret(configService: ConfigService): string {
  const secret = configService.get<string>('JWT_SECRET');
  if (secret && secret.trim().length > 0) {
    return secret;
  }
  const env = configService.get<string>('NODE_ENV');
  if (env === 'production' || env === 'staging') {
    throw new Error(`FATAL: JWT_SECRET must be configured in ${env}.`);
  }
  return 'dev-only-jwt-secret-do-not-use-in-prod';
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private jwtService: JwtService,
    private configService: ConfigService,
    private reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request & { user?: JwtUserPayload }>();
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Header Authorization tidak ditemukan atau tidak valid.');
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      throw new UnauthorizedException('Token autentikasi tidak ditemukan.');
    }

    try {
      const payload = await this.jwtService.verifyAsync<JwtUserPayload>(token, {
        secret: resolveJwtSecret(this.configService),
      });

      if (!payload?.sub || !payload?.companyId || !payload?.role) {
        throw new UnauthorizedException('Klaim token tidak lengkap.');
      }

      request.user = payload;
    } catch {
      throw new UnauthorizedException('Token tidak valid atau sesi telah kedaluwarsa.');
    }

    return true;
  }
}
