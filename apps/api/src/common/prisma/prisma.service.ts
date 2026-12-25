import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Prisma, PrismaClient } from '@ai-coo/database';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super();
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  /**
   * Executes a callback inside a transaction with transaction-local PostgreSQL RLS context.
   * Using is_local = true guarantees pooled connections never retain prior tenant state.
   */
  async withTenantTransaction<T>(
    companyId: string,
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${companyId}, true);`;
      return fn(tx);
    });
  }

  /**
   * Narrow transaction-local bootstrap for unauthenticated login/register under FORCE RLS.
   */
  async withAuthTransaction<T>(
    mode: 'lookup' | 'register',
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.auth_mode', ${mode}, true);`;
      return fn(tx);
    });
  }

  /**
   * @deprecated For isolated E2E test harnesses only. Never call in runtime request paths.
   */
  async setTenant(companyId: string) {
    await this.$executeRaw`SELECT set_config('app.current_tenant_id', ${companyId}, false);`;
  }
}
