---
name: ai-coo-pos-accounting-verify
description: Verify atomic POS stock updates, Kasbon receivable math, transactional sale voids, Cashier Shift Z-Reports, Expenses, and WIB read-model projections in AI COO.
---

# AI COO POS & Accounting Verification

Use this skill when modifying `sales`, `products`, `shifts`, `expenses`, `dashboard`, or projection read models.

## Accounting & Concurrency Rules
1. **Atomic Stock Deduction & Ledger**: Use `tx.product.updateMany({ where: { id, companyId, deletedAt: null, stockQuantity: { gte: qty } }, data: { stockQuantity: { decrement: qty } } })` and assert `count === 1`. Record every `SALE`, `VOID_RESTORE`, `RESTOCK`, `ADJUSTMENT`, and `STOCK_OPNAME` change in `inventory_movements`.
2. **Server-Authoritative Totals & Payment Guards**: Recompute `subtotalAmount`, `discountAmount`, `taxAmount`, `amount`, and `changeAmount` on the server from DB product prices and company `taxRatePct`. Reject cash underpayments (`paidAmount < amount`).
3. **Kasbon Accounting**: `PaymentMethod.KASBON` requires a registered `customerId`, sets `paidAmount = 0`, `paymentStatus = 'UNPAID'`, increments `customer.kasbonBalance`, and settles atomically under `SELECT ... FOR UPDATE` in `POST /sales/:id/settle-kasbon` with `shiftId` linkage.
4. **Transactional Void**: `POST /sales/:id/void` atomically locks status (`where: { id, companyId, status: 'COMPLETED' }`), restores stock + logs `VOID_RESTORE`, voids related `kasbon_payments` and reverses multi-day cashflow projections, decrements `customer.totalSpent` and `kasbonBalance`, and writes an `AuditLog`.
5. **Shift Reconciliation (Z-Report)**: Compute `expectedCash = openingFloat + cashSales + nonVoidedCashKasbonPayments - activeCashExpenses`. Enforce self-cashier or `OWNER` authorization on `closeShift` and persist full `qrisTotal`, `transferTotal`, `kasbonTotal`, `cashExpenseTotal`, `voidTotal`, and `discrepancy`.
6. **WIB Day Boundaries**: Always compute `businessDateWib` (`YYYY-MM-DD`) in `Asia/Jakarta`. Never clamp `grossProfit` or `netProfit` to `0` when actual profit is negative.

## Verification
Run `pnpm --filter @ai-coo/api test` and `pnpm --filter @ai-coo/web test`.
