import {
  Injectable,
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

export interface RateLimitOptions {
  limit: number;
  ttlSeconds: number;
  keyPrefix?: string;
}

export const RATE_LIMIT_KEY = 'rate_limit_options';
export const RateLimit = (options: RateLimitOptions) => SetMetadata(RATE_LIMIT_KEY, options);

interface CounterEntry {
  count: number;
  resetAt: number;
}

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly buckets = new Map<string, CounterEntry>();

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const options = this.reflector.getAllAndOverride<RateLimitOptions | undefined>(RATE_LIMIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!options) {
      return true;
    }

    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: { companyId?: string } }>();
    const ip =
      (typeof request.headers['x-forwarded-for'] === 'string'
        ? request.headers['x-forwarded-for'].split(',')[0]?.trim()
        : request.ip) || 'unknown';
    const scope = request.user?.companyId || ip;
    const routePath = (request.route as { path?: string } | undefined)?.path || request.url;
    const prefix = options.keyPrefix || `${request.method}:${routePath}`;
    const key = `${prefix}:${scope}`;

    const now = Date.now();
    const existing = this.buckets.get(key);

    if (!existing || now >= existing.resetAt) {
      // Bound map size against memory exhaustion from distributed IPs
      if (this.buckets.size > 10_000) {
        for (const [k, v] of this.buckets.entries()) {
          if (now >= v.resetAt) this.buckets.delete(k);
        }
      }
      this.buckets.set(key, { count: 1, resetAt: now + options.ttlSeconds * 1000 });
      return true;
    }

    if (existing.count >= options.limit) {
      const waitSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      throw new HttpException(
        `Terlalu banyak permintaan. Silakan coba lagi dalam ${waitSeconds} detik.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    existing.count += 1;
    return true;
  }
}
