import { AsyncLocalStorage } from 'async_hooks';

export interface TenantStore {
  companyId: string;
  userId?: string;
  role?: string;
}

export class TenantContext {
  private static storage = new AsyncLocalStorage<TenantStore>();

  static run<T>(context: string | TenantStore, fn: () => T): T {
    const store: TenantStore = typeof context === 'string' ? { companyId: context } : context;
    return this.storage.run(store, fn);
  }

  static getStore(): TenantStore | undefined {
    return this.storage.getStore();
  }

  static getCompanyId(): string | undefined {
    return this.storage.getStore()?.companyId;
  }

  static getUserId(): string | undefined {
    return this.storage.getStore()?.userId;
  }

  static getRole(): string | undefined {
    return this.storage.getStore()?.role;
  }
}
