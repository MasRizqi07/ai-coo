---
name: ai-coo-pos-accounting-verify
description: Verify atomic POS stock updates, Kasbon receivable math, transactional sale voids, Cashier Shift Z-Reports, and WIB read-model projections in AI COO.
---

# AI COO POS & Accounting Verification

Use this skill when modifying `sales`, `products`, `shifts`, `dashboard`, or projection read models.

## Accounting & Concurrency Rules
1. **Atomic Stock Deduction**: Never check `product.stockQuantity < qty` in JS and decrement separately. Use `tx.product.updateMany({ where: { id, companyId, deletedAt: null, stockQuantity: { gte: qty } }, data: { stockQuantity: { decrement: qty } } })` and assert `count === 1`.
2. **Kasbon Accounting**: `PaymentMethod.KASBON` requires a valid `customerId`, sets `paidAmount = 0`, `paymentStatus = 'UNPAID'`, and only counts toward realized cash when settled via `POST /sales/:id/settle-kasbon`.
3. **Transactional Void**: `POST /sales/:id/void` runs inside `$transaction`: marks sale `VOIDED`, restores product stock, decrements customer `totalSpent`, and adjusts `DailySalesSummary` and `ProductVelocityDaily`.
4. **WIB Day Boundaries**: Compute `businessDateWib` (`YYYY-MM-DD`) using `Asia/Jakarta` timezone so midnight WIB splits daily charts and shift summaries accurately.
5. **Shift Reconciliation**: Open/close shifts in `cashier_shifts` table; compute `expectedCash = openingFloat + sum(COMPLETED CASH sales during shift window)`.

## Verification
Run `pnpm --filter @ai-coo/api test` and `pnpm --filter @ai-coo/web test`.
