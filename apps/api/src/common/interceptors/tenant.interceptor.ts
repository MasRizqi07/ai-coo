import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  UnauthorizedException,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { TenantContext } from '../context/tenant-context';
import { AuthenticatedRequest } from '../types/authenticated-request.interface';

/**
 * Binds authenticated tenant and actor metadata into AsyncLocalStorage.
 * Database RLS is enforced per-transaction via PrismaService.withTenantTransaction.
 */
@Injectable()
export class TenantInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.user;

    if (!user || !user.companyId) {
      throw new UnauthorizedException('Konteks tenant atau identitas perusahaan tidak ditemukan.');
    }

    return new Observable((subscriber) => {
      TenantContext.run(
        {
          companyId: user.companyId,
          userId: user.sub,
          role: user.role,
        },
        () => {
          const subscription = next.handle().subscribe({
            next: (val) => subscriber.next(val),
            error: (err) => subscriber.error(err),
            complete: () => subscriber.complete(),
          });
          return () => subscription.unsubscribe();
        },
      );
    });
  }
}
