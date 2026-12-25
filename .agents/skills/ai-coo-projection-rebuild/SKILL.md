---
name: ai-coo-projection-rebuild
description: Maintain and rebuild CQRS read models (DailySalesSummary, ProductVelocityDaily, DailyCashflowSummary, ProjectionCheckpoint) in AI COO.
---

# AI COO CQRS Projections & Rebuild

Use this skill when modifying sales, kasbon settlements, voids, expenses, dashboard charts, or AI velocity queries.

## Read-Model Tables (All Tenant-Scoped + RLS Forced)
1. `daily_sales_summary` (`companyId`, `businessDateWib`): total completed sales revenue, COGS, gross profit, and sales count per WIB day.
2. `product_velocity_daily` (`companyId`, `productId`, `businessDateWib`): daily units sold and revenue per product in WIB.
3. `daily_cashflow_summary` (`companyId`, `businessDateWib`): realized cash/non-cash inflows (POS + kasbon settlements) and daily OpEx outflows (`expenses`).
4. `projection_checkpoints` (`companyId`, `name`): tenant-scoped checkpoint tracking last rebuild timestamp and cursor.

## Invariants
- **Inline Writes**: Every `createSale`, `voidSale`, `settleKasbon`, `createExpense`, and `deleteExpense` updates the affected read models inside the same `withTenantTransaction`.
- **Idempotent Catch-Up / Rebuild**: `POST /dashboard/projections/rebuild` (Owner-only, `ProjectionRebuilderService`) clears and deterministically replays all completed sales, non-voided kasbon payments, and non-deleted expenses for the active tenant inside one transaction, then updates `projection_checkpoints`.
- **AI & Dashboard Reads**: Dashboard trends and AI fast-moving product analytics read from these projection tables instead of running full-table `sale_items` scans on every request.

## Verification
Trigger `POST /dashboard/projections/rebuild` via `/settings` -> **Tampilan & Sistem** or run backend Jest suites (`pnpm --filter @ai-coo/api test`).
