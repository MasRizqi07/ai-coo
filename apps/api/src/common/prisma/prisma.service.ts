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
   * Using is_local = true prevents tenant leakage across pooled connections.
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
   * Legacy helper kept for session-scoped test harnesses; prefer withTenantTransaction.
   */
  async setTenant(companyId: string) {
    await this.$executeRaw`SELECT set_config('app.current_tenant_id', ${companyId}, false);`;
  }
}
