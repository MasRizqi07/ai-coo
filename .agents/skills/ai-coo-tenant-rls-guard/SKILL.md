---
name: ai-coo-tenant-rls-guard
description: Enforce strict multi-tenant RLS isolation, AsyncLocalStorage TenantContext, RBAC RolesGuard, and safe BullMQ worker context in AI COO.
---

# AI COO Tenant & RLS Guard

Use this skill when creating or modifying NestJS modules, Prisma repositories, Auth guards, or BullMQ workers.

## Mandatory Guardrails
1. **Transaction-Local RLS**: Never use session-scoped `set_config('app.current_tenant_id', companyId, false)` across pooled connections. Use `PrismaService.withTenantTransaction(companyId, fn)` which runs `set_config('app.current_tenant_id', companyId, true)` inside `$transaction`.
2. **Dual Isolation**: Always filter every Prisma `where` clause by `companyId: TenantContext.getCompanyId()` in addition to PostgreSQL RLS.
3. **RBAC (`RolesGuard`)**: Decorate Owner-only endpoints (`ai-insights`, `dashboard`, `companies` PATCH, `products` DELETE, `customers` DELETE, `sales` void) with `@Roles(Role.OWNER)`.
4. **Worker Isolation**: Every BullMQ job must carry a single `companyId` (fan-out per tenant) and execute inside `TenantContext.run(companyId, ...)`.
5. **Secrets**: Never hardcode fallback `JWT_SECRET` values; always require `JWT_SECRET` in production via `ConfigService`.

## Verification
Run `pnpm --filter @ai-coo/api test` and `pnpm --filter @ai-coo/api test:e2e` (when PostgreSQL/Redis are running).
