---
name: ai-coo-contract-sync
description: Enforce end-to-end contract synchronization across Prisma, @ai-coo/shared-types, @ai-coo/validation, NestJS controllers, and Next.js Server Actions/views.
---

# AI COO Contract Sync

Use this skill whenever adding or modifying a database field, API DTO, endpoint response, or frontend Server Action.

## 5-Layer Synchronization Checklist
1. **Database (`packages/database/prisma/schema.prisma`)**: Update model fields and run `pnpm --filter @ai-coo/database generate`.
2. **Types (`packages/shared-types/src/`)**: Export canonical `camelCase` interfaces/DTOs and rebuild `@ai-coo/shared-types`.
3. **Validation (`packages/validation/src/schemas/`)**: Update Zod schemas matching the DTOs and rebuild `@ai-coo/validation`.
4. **Backend (`apps/api/src/modules/`)**:
   - Validate request body with `ZodValidationPipe`.
   - Verify controller response mappers explicitly return all fields required by the frontend (never drop `email`, `lastPurchaseAt`, `product.name`, `status`, `paymentStatus`, or `actionItems`).
5. **Frontend (`apps/web/src/app/actions/` & `client-view.tsx`)**:
   - Import types exclusively from `@ai-coo/shared-types` instead of re-declaring local diverging interfaces.
   - Ensure `fetchApi` extracts `{ error: { message } }` from NestJS `HttpExceptionFilter`.

## Verification
Run `pnpm build`, `pnpm typecheck`, `pnpm lint`, and `pnpm test`.
