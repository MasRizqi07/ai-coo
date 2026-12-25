import { ExceptionFilter, Catch, ArgumentsHost, HttpException, HttpStatus } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Logger } from '@ai-coo/logger';

interface PrismaKnownErrorLike {
  code?: string;
  meta?: { target?: unknown };
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger({ service: 'HttpExceptionFilter' });

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let message = 'Terjadi kesalahan internal pada server. Silakan coba beberapa saat lagi.';
    let details: Record<string, unknown> | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
        const resp = exceptionResponse as Record<string, unknown>;
        if (typeof resp['message'] === 'string') {
          message = resp['message'];
        } else if (Array.isArray(resp['message'])) {
          message = 'Validasi input gagal';
          details = { validationErrors: resp['message'] };
        }
      }

      code = this.statusToCode(status);
    } else if (this.isPrismaKnownError(exception)) {
      const prismaCode = exception.code;
      if (prismaCode === 'P2002') {
        status = HttpStatus.CONFLICT;
        code = 'CONFLICT';
        message = 'Data duplikat sudah terdaftar (email atau kode SKU telah digunakan).';
      } else if (prismaCode === 'P2025') {
        status = HttpStatus.NOT_FOUND;
        code = 'NOT_FOUND';
        message = 'Data yang diminta tidak ditemukan.';
      } else if (prismaCode === 'P2003') {
        status = HttpStatus.BAD_REQUEST;
        code = 'BAD_REQUEST';
        message = 'Referensi data terkait tidak valid.';
      }
    }

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      const correlationId = request?.headers?.['x-correlation-id'];
      this.logger.error('Unhandled server exception', exception, {
        method: request?.method,
        path: request?.url,
        correlationId: typeof correlationId === 'string' ? correlationId : undefined,
      });
    }

    response.status(status).json({
      error: {
        code,
        message,
        ...(details ? { details } : {}),
      },
    });
  }

  private isPrismaKnownError(err: unknown): err is PrismaKnownErrorLike {
    return (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      typeof (err as PrismaKnownErrorLike).code === 'string' &&
      ((err as PrismaKnownErrorLike).code as string).startsWith('P2')
    );
  }

  private statusToCode(status: number): string {
    const codeMap: Record<number, string> = {
      [HttpStatus.BAD_REQUEST]: 'BAD_REQUEST',
      [HttpStatus.UNAUTHORIZED]: 'UNAUTHORIZED',
      [HttpStatus.FORBIDDEN]: 'FORBIDDEN',
      [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
      [HttpStatus.CONFLICT]: 'CONFLICT',
      [HttpStatus.UNPROCESSABLE_ENTITY]: 'UNPROCESSABLE_ENTITY',
      [HttpStatus.TOO_MANY_REQUESTS]: 'TOO_MANY_REQUESTS',
      [HttpStatus.INTERNAL_SERVER_ERROR]: 'INTERNAL_ERROR',
    };
    return codeMap[status] || 'UNKNOWN_ERROR';
  }
}
