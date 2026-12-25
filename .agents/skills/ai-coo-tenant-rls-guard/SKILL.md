---
name: ai-coo-tenant-rls-guard
description: Enforce strict multi-tenant RLS isolation, AsyncLocalStorage TenantContext, RBAC RolesGuard, and safe BullMQ worker context in AI COO.
---

# AI COO Tenant & RLS Guard

Use this skill when creating or modifying NestJS modules, Prisma repositories, Auth guards, or BullMQ workers.

## Mandatory Guardrails
1. **Transaction-Local RLS**: Never use session-scoped `set_config('app.current_tenant_id', companyId, false)` across pooled connections. Use `PrismaService.withTenantTransaction(companyId, fn)` which sets `set_config('app.current_tenant_id', companyId, true)` inside `$transaction`.
2. **Narrow Auth Lookup / Register RLS**: For unauthenticated `/auth/login` and `/auth/register`, use `PrismaService.withAuthTransaction('lookup' | 'register', fn)` which scopes `app.auth_mode` to that single transaction only.
3. **Dual Isolation**: Always filter every Prisma `where` clause by `companyId` from `TenantContext.getCompanyId()` in addition to PostgreSQL `FORCE ROW LEVEL SECURITY` on all 16 tenant tables.
4. **RBAC (`RolesGuard`)**: Decorate Owner-only endpoints (`ai-insights`, `dashboard`, `companies` PATCH/onboarding, `team` CRUD, `products` POST/PATCH/restock/adjust-stock/DELETE, `customers` DELETE, `sales` void, `shifts` history, `expenses` DELETE) with `@Roles(Role.OWNER)`.
5. **Rate Limiting & Deactivated Users**: Apply `@RateLimit` to `/auth/login` and `/auth/register`, normalize emails to lowercase, and reject users with `isActive === false` in both login and JWT validation.
6. **Worker Isolation**: Every BullMQ job carries a single `companyId` via `upsertJobScheduler` fan-out and executes inside `TenantContext.run({ companyId }, ...)`.

## Verification
Run `pnpm --filter @ai-coo/api test` and `pnpm --filter @ai-coo/api test:e2e` (when PostgreSQL/Redis are running).
