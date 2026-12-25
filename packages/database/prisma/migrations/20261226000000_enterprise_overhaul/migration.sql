-- Enterprise Overhaul Migration:
-- 1) Adds InventoryMovement, Expense, InsightActionExecution, AuditLog, DailyCashflowSummary
-- 2) Enhances Company, User, Product, Sale, KasbonPayment, CashierShift, ProjectionCheckpoint
-- 3) Fixes missing foreign keys, indexes, partial unique constraints, and complete RLS policies

DO $$ BEGIN
  CREATE TYPE "InventoryMovementType" AS ENUM ('SALE', 'VOID_RESTORE', 'RESTOCK', 'ADJUSTMENT', 'STOCK_OPNAME');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "ExpenseCategory" AS ENUM ('BAHAN_BAKU', 'OPERASIONAL', 'GAJI', 'UTILITAS', 'LAINNYA');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "ActionExecutionStatus" AS ENUM ('PENDING', 'COMPLETED', 'DISMISSED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "companies"
  ADD COLUMN IF NOT EXISTS "receipt_footer" TEXT,
  ADD COLUMN IF NOT EXISTS "tax_rate_pct" DECIMAL(5, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "default_low_stock_level" INTEGER NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS "default_kasbon_limit" DECIMAL(12, 2),
  ADD COLUMN IF NOT EXISTS "onboarding_completed_at" TIMESTAMP(3);

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "is_active" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "last_login_at" TIMESTAMP(3);

ALTER TABLE "products"
  ADD COLUMN IF NOT EXISTS "barcode" TEXT,
  ADD COLUMN IF NOT EXISTS "unit" TEXT NOT NULL DEFAULT 'pcs';

ALTER TABLE "sales"
  ADD COLUMN IF NOT EXISTS "cashier_id" TEXT,
  ADD COLUMN IF NOT EXISTS "receipt_number" TEXT,
  ADD COLUMN IF NOT EXISTS "subtotal_amount" DECIMAL(12, 2),
  ADD COLUMN IF NOT EXISTS "discount_amount" DECIMAL(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "tax_amount" DECIMAL(12, 2) NOT NULL DEFAULT 0;

DO $$ BEGIN
  ALTER TABLE "sales"
    ADD CONSTRAINT "sales_shift_id_fkey"
    FOREIGN KEY ("shift_id") REFERENCES "cashier_shifts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "sales"
    ADD CONSTRAINT "sales_cashier_id_fkey"
    FOREIGN KEY ("cashier_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "kasbon_payments"
  ADD COLUMN IF NOT EXISTS "shift_id" TEXT,
  ADD COLUMN IF NOT EXISTS "recorded_by_user_id" TEXT,
  ADD COLUMN IF NOT EXISTS "voided_at" TIMESTAMP(3);

DO $$ BEGIN
  ALTER TABLE "kasbon_payments"
    ADD CONSTRAINT "kasbon_payments_shift_id_fkey"
    FOREIGN KEY ("shift_id") REFERENCES "cashier_shifts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "cashier_shifts"
  ADD COLUMN IF NOT EXISTS "closed_by_user_id" TEXT,
  ADD COLUMN IF NOT EXISTS "qris_total" DECIMAL(12, 2),
  ADD COLUMN IF NOT EXISTS "transfer_total" DECIMAL(12, 2),
  ADD COLUMN IF NOT EXISTS "kasbon_total" DECIMAL(12, 2),
  ADD COLUMN IF NOT EXISTS "cash_expense_total" DECIMAL(12, 2),
  ADD COLUMN IF NOT EXISTS "void_total" DECIMAL(12, 2);

DO $$ BEGIN
  ALTER TABLE "cashier_shifts"
    ADD CONSTRAINT "cashier_shifts_closed_by_user_id_fkey"
    FOREIGN KEY ("closed_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS "inventory_movements" (
  "id" TEXT NOT NULL,
  "company_id" TEXT NOT NULL,
  "product_id" TEXT NOT NULL,
  "type" "InventoryMovementType" NOT NULL,
  "quantity_delta" INTEGER NOT NULL,
  "stock_before" INTEGER NOT NULL,
  "stock_after" INTEGER NOT NULL,
  "unit_cost" DECIMAL(12, 2),
  "reference_id" TEXT,
  "notes" TEXT,
  "actor_user_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "inventory_movements_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "inventory_movements_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "inventory_movements_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "inventory_movements_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "expenses" (
  "id" TEXT NOT NULL,
  "company_id" TEXT NOT NULL,
  "shift_id" TEXT,
  "recorded_by_user_id" TEXT,
  "category" "ExpenseCategory" NOT NULL DEFAULT 'OPERASIONAL',
  "amount" DECIMAL(12, 2) NOT NULL,
  "payment_method" "PaymentMethod" NOT NULL DEFAULT 'CASH',
  "description" TEXT NOT NULL,
  "business_date_wib" TEXT NOT NULL,
  "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "expenses_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "expenses_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "expenses_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "cashier_shifts"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "expenses_recorded_by_user_id_fkey" FOREIGN KEY ("recorded_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "daily_cashflow_summaries" (
  "id" TEXT NOT NULL,
  "company_id" TEXT NOT NULL,
  "business_date_wib" TEXT NOT NULL,
  "cash_in" DECIMAL(14, 2) NOT NULL DEFAULT 0,
  "qris_in" DECIMAL(14, 2) NOT NULL DEFAULT 0,
  "transfer_in" DECIMAL(14, 2) NOT NULL DEFAULT 0,
  "kasbon_issued" DECIMAL(14, 2) NOT NULL DEFAULT 0,
  "kasbon_collected" DECIMAL(14, 2) NOT NULL DEFAULT 0,
  "expense_cash_out" DECIMAL(14, 2) NOT NULL DEFAULT 0,
  "expense_non_cash_out" DECIMAL(14, 2) NOT NULL DEFAULT 0,
  "net_cashflow" DECIMAL(14, 2) NOT NULL DEFAULT 0,
  "net_profit_estimate" DECIMAL(14, 2) NOT NULL DEFAULT 0,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "daily_cashflow_summaries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "daily_cashflow_summaries_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "insight_action_executions" (
  "id" TEXT NOT NULL,
  "company_id" TEXT NOT NULL,
  "insight_id" TEXT NOT NULL,
  "action_index" INTEGER NOT NULL,
  "status" "ActionExecutionStatus" NOT NULL DEFAULT 'PENDING',
  "completed_by_user_id" TEXT,
  "completed_at" TIMESTAMP(3),
  "notes" TEXT,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "insight_action_executions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "insight_action_executions_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "insight_action_executions_insight_id_fkey" FOREIGN KEY ("insight_id") REFERENCES "insights"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "insight_action_executions_completed_by_user_id_fkey" FOREIGN KEY ("completed_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "audit_logs" (
  "id" TEXT NOT NULL,
  "company_id" TEXT NOT NULL,
  "actor_user_id" TEXT,
  "action" TEXT NOT NULL,
  "entity_type" TEXT NOT NULL,
  "entity_id" TEXT NOT NULL,
  "metadata" JSONB,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "audit_logs_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "audit_logs_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- Tenant-scope projection_checkpoints cleanly
DROP TABLE IF EXISTS "projection_checkpoints";
CREATE TABLE "projection_checkpoints" (
  "company_id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "last_processed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "metadata" JSONB,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "projection_checkpoints_pkey" PRIMARY KEY ("company_id", "name"),
  CONSTRAINT "projection_checkpoints_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Indexes & Partial Unique Constraints
CREATE INDEX IF NOT EXISTS "users_company_id_is_active_idx" ON "users"("company_id", "is_active");
CREATE INDEX IF NOT EXISTS "products_company_id_barcode_idx" ON "products"("company_id", "barcode");
CREATE UNIQUE INDEX IF NOT EXISTS "products_company_sku_active_key" ON "products"("company_id", "sku") WHERE "deleted_at" IS NULL AND "sku" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "sales_shift_id_idx" ON "sales"("shift_id");
CREATE INDEX IF NOT EXISTS "sales_cashier_id_idx" ON "sales"("cashier_id");
CREATE INDEX IF NOT EXISTS "kasbon_payments_company_id_idx" ON "kasbon_payments"("company_id");
CREATE INDEX IF NOT EXISTS "kasbon_payments_sale_id_idx" ON "kasbon_payments"("sale_id");
CREATE INDEX IF NOT EXISTS "kasbon_payments_shift_id_idx" ON "kasbon_payments"("shift_id");
CREATE INDEX IF NOT EXISTS "cashier_shifts_user_id_idx" ON "cashier_shifts"("user_id");
CREATE UNIQUE INDEX IF NOT EXISTS "cashier_shifts_company_user_open_key" ON "cashier_shifts"("company_id", "user_id") WHERE "status" = 'OPEN';
CREATE INDEX IF NOT EXISTS "inventory_movements_company_product_created_idx" ON "inventory_movements"("company_id", "product_id", "created_at");
CREATE INDEX IF NOT EXISTS "inventory_movements_company_created_idx" ON "inventory_movements"("company_id", "created_at");
CREATE INDEX IF NOT EXISTS "expenses_company_date_idx" ON "expenses"("company_id", "business_date_wib");
CREATE INDEX IF NOT EXISTS "expenses_company_deleted_idx" ON "expenses"("company_id", "deleted_at");
CREATE INDEX IF NOT EXISTS "expenses_shift_id_idx" ON "expenses"("shift_id");
CREATE UNIQUE INDEX IF NOT EXISTS "daily_cashflow_summaries_company_date_key" ON "daily_cashflow_summaries"("company_id", "business_date_wib");
CREATE UNIQUE INDEX IF NOT EXISTS "insight_action_executions_insight_idx_key" ON "insight_action_executions"("insight_id", "action_index");
CREATE INDEX IF NOT EXISTS "insight_action_executions_company_insight_idx" ON "insight_action_executions"("company_id", "insight_id");
CREATE INDEX IF NOT EXISTS "audit_logs_company_created_idx" ON "audit_logs"("company_id", "created_at");
CREATE INDEX IF NOT EXISTS "audit_logs_company_entity_idx" ON "audit_logs"("company_id", "entity_type", "entity_id");

-- Update users RLS policy to allow narrow transaction-local auth bootstrap ('app.auth_mode' = 'lookup')
DROP POLICY IF EXISTS "tenant_isolation_users" ON "users";
CREATE POLICY "tenant_isolation_users" ON "users"
  AS PERMISSIVE FOR ALL TO PUBLIC
  USING (
    company_id = current_setting('app.current_tenant_id', true)
    OR current_setting('app.auth_mode', true) = 'lookup'
  )
  WITH CHECK (
    company_id = current_setting('app.current_tenant_id', true)
    OR current_setting('app.auth_mode', true) = 'register'
  );

-- Enable & Force RLS on all new tenant tables
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'inventory_movements',
    'expenses',
    'daily_cashflow_summaries',
    'insight_action_executions',
    'audit_logs',
    'projection_checkpoints'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "tenant_isolation_%s" ON %I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "tenant_isolation_%s" ON %I AS PERMISSIVE FOR ALL TO PUBLIC USING (company_id = current_setting(''app.current_tenant_id'', true)) WITH CHECK (company_id = current_setting(''app.current_tenant_id'', true));',
      tbl,
      tbl
    );
  END LOOP;
END $$;
