# AGENTS.md - AI COO Project Engineering Rules

This repository is the **AI COO** monorepo for Indonesian UMKM (Next.js 15 App Router, NestJS 11, Prisma 5, PostgreSQL 16 with RLS, Redis/BullMQ, Turborepo, pnpm).

## 1. Architecture & Directory Conventions
- `apps/api`: NestJS 11 Clean Architecture backend (`common/`, `modules/<domain>/{domain,application,infrastructure,presentation}`).
- `apps/web`: Next.js 15 App Router frontend (`src/app/(auth)`, `src/app/(dashboard)`, `src/app/actions`, `src/components`, `src/lib`). Do not recreate empty `src/features/` scaffolding.
- `packages/database`: Prisma schema, migrations, RLS SQL, generated client.
- `packages/shared-types`: Canonical TypeScript DTOs, enums, and API response interfaces (always `camelCase`).
- `packages/validation`: Shared Zod schemas used by both `apps/api` (`ZodValidationPipe`) and `apps/web`.
- `packages/security`: Helmet/CORS security presets.
- `packages/logger`: Structured Pino logger (`Logger`).

## 2. Hard Engineering Invariants
1. **Zero Simulated UI Features:** Never ship buttons, diagnostics, void actions, AI triggers, or charts backed by `setTimeout`, `Math.random()`, or client-only `localStorage` pretending to persist server state. Every control must hit a real backend endpoint or not exist.
2. **Single Canonical Contract (`camelCase`):** All REST API payloads and `@ai-coo/shared-types` interfaces must use identical `camelCase` field names (e.g., `actionItems`, `targetType`, `targetName`, `whatsappMessage`).
3. **Strict Multi-Tenant Isolation & RBAC:**
   - Every tenant-scoped query must include `companyId` from `TenantContext.getCompanyId()` AND use transaction-scoped RLS (`set_config('app.current_tenant_id', companyId, true)`) when executing under non-superuser DB roles.
   - Owner-only endpoints (`ai-insights`, `dashboard`, `companies` profile update, product/customer delete, sale void, shift reports) must enforce `@Roles(Role.OWNER)` via `RolesGuard`.
4. **Indonesian Business Timezone (WIB / `Asia/Jakarta`):** All daily aggregations, sales charts, shift reports, and AI daily summaries must compute day boundaries in `Asia/Jakarta` (UTC+7), never raw UTC ISO slices.
5. **Atomic Inventory & Honest Accounting:**
   - Stock deduction must use conditional atomic updates (`where: { id, companyId, stockQuantity: { gte: qty } }`) inside Prisma `$transaction`.
   - `KASBON` transactions are unpaid credit (`paidAmount = 0`, `paymentStatus = 'UNPAID'`) and require a registered `customerId`.
6. **Cache-First AI Insights:** `GET /ai-insights/latest` must never call OpenAI synchronously. It reads Redis -> PostgreSQL -> deterministic fallback. Fresh LLM generation runs only via scheduled BullMQ per-tenant fan-out jobs or rate-limited `POST /ai-insights/generate`.
7. **Build & Verification Safety Net:** Never re-enable `ignoreDuringBuilds` or `ignoreBuildErrors` in `apps/web/next.config.ts`. Always run `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` after changes.

## 3. Project-Local Skills
- `.agents/skills/ai-coo-contract-sync/SKILL.md`: Synchronizing Prisma schema, shared-types, validation, NestJS controllers, and Next.js actions/views.
- `.agents/skills/ai-coo-tenant-rls-guard/SKILL.md`: Multi-tenant RLS, `TenantContext`, BullMQ worker isolation, and RBAC verification.
- `.agents/skills/ai-coo-pos-accounting-verify/SKILL.md`: POS atomic stock, Kasbon receivables, Void/reversal, Cashier Shifts, and WIB read models.
