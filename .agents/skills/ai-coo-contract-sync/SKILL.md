---
name: ai-coo-contract-sync
description: Enforce end-to-end contract synchronization across Prisma, @ai-coo/shared-types, @ai-coo/validation, NestJS controllers, and Next.js Server Actions/views.
---

# AI COO Contract Sync

Use this skill whenever adding or modifying a database field, API DTO, endpoint response, or frontend Server Action.

## 5-Layer Synchronization Checklist
1. **Database (`packages/database/prisma/schema.prisma`, `migrations/`, `rls.sql`)**:
   - Update models and enums (`InventoryMovementType`, `ExpenseCategory`, `ActionExecutionStatus`, `Sale`, `Product`, `CashierShift`, `Expense`, `DailyCashflowSummary`, `InsightActionExecution`, `AuditLog`).
   - Run `pnpm --filter @ai-coo/database build` to regenerate Prisma Client.
   - Keep `packages/database/prisma/rls.sql` aligned with every tenant-scoped table.
2. **Types (`packages/shared-types/src/`)**:
   - Export canonical `camelCase` enums, interfaces, and DTOs (`ExpenseRecord`, `InventoryMovementRecord`, `TeamMember`, `ProjectionRebuildResponse`, `ProductAlertSummary`).
   - Rebuild with `pnpm --filter @ai-coo/shared-types build`.
3. **Validation (`packages/validation/src/schemas/`)**:
   - Update Zod schemas (`auth.schema.ts`, `dto.schema.ts`) to match DTOs and rebuild `@ai-coo/validation`.
4. **Backend (`apps/api/src/modules/`)**:
   - Validate request body with `ZodValidationPipe`.
   - Ensure response mappers preserve all fields required by the frontend (`receiptNumber`, `discountAmount`, `taxAmount`, `cashierName`, `kasbonBalance`, `unit`, `barcode`, `executionStatus`, `qrisTotal`, `cashExpenseTotal`).
5. **Frontend (`apps/web/src/app/actions/` & `client-view.tsx`)**:
   - Import types exclusively from `@ai-coo/shared-types`.
   - Validate numeric `FormData` values with `Number.isFinite` before calling `fetchApi`.
   - Revalidate every affected App Router path (`/sales`, `/sales/history`, `/shifts`, `/expenses`, `/products`, `/customers`, `/dashboard`, `/insights`, `/settings`).

## Verification
Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build`.
