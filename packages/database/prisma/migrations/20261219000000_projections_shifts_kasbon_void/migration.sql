-- Add SaleStatus, PaymentStatus, ShiftStatus enums and operational/projection tables

DO $$ BEGIN
  CREATE TYPE "SaleStatus" AS ENUM ('COMPLETED', 'VOIDED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "PaymentStatus" AS ENUM ('PAID', 'UNPAID', 'PARTIAL');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "ShiftStatus" AS ENUM ('OPEN', 'CLOSED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "customers"
  ADD COLUMN IF NOT EXISTS "address" TEXT,
  ADD COLUMN IF NOT EXISTS "kasbon_balance" DECIMAL(12, 2) NOT NULL DEFAULT 0;

ALTER TABLE "products"
  ADD COLUMN IF NOT EXISTS "cost_price" DECIMAL(12, 2);

ALTER TABLE "sale_items"
  ADD COLUMN IF NOT EXISTS "cost_at_sale" DECIMAL(12, 2);

ALTER TABLE "insights"
  ADD COLUMN IF NOT EXISTS "model_used" TEXT,
  ADD COLUMN IF NOT EXISTS "prompt_tokens" INTEGER,
  ADD COLUMN IF NOT EXISTS "completion_tokens" INTEGER;

CREATE TABLE IF NOT EXISTS "cashier_shifts" (
  "id" TEXT NOT NULL,
  "company_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "opening_float" DECIMAL(12, 2) NOT NULL,
  "expected_cash" DECIMAL(12, 2),
  "actual_cash" DECIMAL(12, 2),
  "discrepancy" DECIMAL(12, 2),
  "notes" TEXT,
  "status" "ShiftStatus" NOT NULL DEFAULT 'OPEN',
  "opened_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "closed_at" TIMESTAMP(3),
  CONSTRAINT "cashier_shifts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "cashier_shifts_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "cashier_shifts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

ALTER TABLE "sales"
  ADD COLUMN IF NOT EXISTS "shift_id" TEXT,
  ADD COLUMN IF NOT EXISTS "status" "SaleStatus" NOT NULL DEFAULT 'COMPLETED',
  ADD COLUMN IF NOT EXISTS "payment_status" "PaymentStatus" NOT NULL DEFAULT 'PAID',
  ADD COLUMN IF NOT EXISTS "due_date" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "voided_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "void_reason" TEXT;

CREATE TABLE IF NOT EXISTS "kasbon_payments" (
  "id" TEXT NOT NULL,
  "company_id" TEXT NOT NULL,
  "sale_id" TEXT NOT NULL,
  "amount" DECIMAL(12, 2) NOT NULL,
  "payment_method" "PaymentMethod" NOT NULL DEFAULT 'CASH',
  "notes" TEXT,
  "paid_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "kasbon_payments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "kasbon_payments_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "kasbon_payments_sale_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "sales"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "daily_sales_summaries" (
  "id" TEXT NOT NULL,
  "company_id" TEXT NOT NULL,
  "business_date_wib" TEXT NOT NULL,
  "gross_revenue" DECIMAL(14, 2) NOT NULL DEFAULT 0,
  "net_revenue" DECIMAL(14, 2) NOT NULL DEFAULT 0,
  "gross_cost" DECIMAL(14, 2) NOT NULL DEFAULT 0,
  "cash_total" DECIMAL(14, 2) NOT NULL DEFAULT 0,
  "qris_total" DECIMAL(14, 2) NOT NULL DEFAULT 0,
  "transfer_total" DECIMAL(14, 2) NOT NULL DEFAULT 0,
  "kasbon_total" DECIMAL(14, 2) NOT NULL DEFAULT 0,
  "void_total" DECIMAL(14, 2) NOT NULL DEFAULT 0,
  "tx_count" INTEGER NOT NULL DEFAULT 0,
  "void_count" INTEGER NOT NULL DEFAULT 0,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "daily_sales_summaries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "daily_sales_summaries_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "product_velocity_daily" (
  "id" TEXT NOT NULL,
  "company_id" TEXT NOT NULL,
  "product_id" TEXT NOT NULL,
  "business_date_wib" TEXT NOT NULL,
  "units_sold" INTEGER NOT NULL DEFAULT 0,
  "revenue" DECIMAL(14, 2) NOT NULL DEFAULT 0,
  "cost_total" DECIMAL(14, 2) NOT NULL DEFAULT 0,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "product_velocity_daily_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "product_velocity_daily_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "product_velocity_daily_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "projection_checkpoints" (
  "name" TEXT NOT NULL,
  "last_processed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "metadata" JSONB,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "projection_checkpoints_pkey" PRIMARY KEY ("name")
);

CREATE UNIQUE INDEX IF NOT EXISTS "daily_sales_summaries_company_id_business_date_wib_key" ON "daily_sales_summaries"("company_id", "business_date_wib");
CREATE UNIQUE INDEX IF NOT EXISTS "product_velocity_daily_company_id_product_id_business_date_wib_key" ON "product_velocity_daily"("company_id", "product_id", "business_date_wib");
CREATE INDEX IF NOT EXISTS "sales_company_id_date_idx" ON "sales"("company_id", "date");
CREATE INDEX IF NOT EXISTS "sales_company_id_status_idx" ON "sales"("company_id", "status");
CREATE INDEX IF NOT EXISTS "cashier_shifts_company_id_status_idx" ON "cashier_shifts"("company_id", "status");
CREATE INDEX IF NOT EXISTS "insights_company_id_generated_at_idx" ON "insights"("company_id", "generated_at");

-- Enable RLS on newly created tenant tables
ALTER TABLE "cashier_shifts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cashier_shifts" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_cashier_shifts" ON "cashier_shifts";
CREATE POLICY "tenant_isolation_cashier_shifts" ON "cashier_shifts"
  AS PERMISSIVE FOR ALL TO PUBLIC
  USING (company_id = current_setting('app.current_tenant_id', true))
  WITH CHECK (company_id = current_setting('app.current_tenant_id', true));

ALTER TABLE "kasbon_payments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "kasbon_payments" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_kasbon_payments" ON "kasbon_payments";
CREATE POLICY "tenant_isolation_kasbon_payments" ON "kasbon_payments"
  AS PERMISSIVE FOR ALL TO PUBLIC
  USING (company_id = current_setting('app.current_tenant_id', true))
  WITH CHECK (company_id = current_setting('app.current_tenant_id', true));

ALTER TABLE "daily_sales_summaries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "daily_sales_summaries" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_daily_sales_summaries" ON "daily_sales_summaries";
CREATE POLICY "tenant_isolation_daily_sales_summaries" ON "daily_sales_summaries"
  AS PERMISSIVE FOR ALL TO PUBLIC
  USING (company_id = current_setting('app.current_tenant_id', true))
  WITH CHECK (company_id = current_setting('app.current_tenant_id', true));

ALTER TABLE "product_velocity_daily" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "product_velocity_daily" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_product_velocity_daily" ON "product_velocity_daily";
CREATE POLICY "tenant_isolation_product_velocity_daily" ON "product_velocity_daily"
  AS PERMISSIVE FOR ALL TO PUBLIC
  USING (company_id = current_setting('app.current_tenant_id', true))
  WITH CHECK (company_id = current_setting('app.current_tenant_id', true));
