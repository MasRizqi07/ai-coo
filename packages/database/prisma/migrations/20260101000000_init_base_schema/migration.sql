-- Initial Base Schema Migration (idempotent for fresh PostgreSQL databases)

DO $$ BEGIN
  CREATE TYPE "BusinessType" AS ENUM ('WARKOP', 'TOKO_BANGUNAN', 'LAUNDRY', 'BENGKEL', 'RETAIL', 'DISTRIBUTOR', 'OTHER');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "Role" AS ENUM ('OWNER', 'STAFF');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "InsightType" AS ENUM ('SALES', 'INVENTORY', 'REVENUE', 'DAILY_BRIEF');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'QRIS', 'TRANSFER', 'KASBON');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS "companies" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "businessType" "BusinessType" NOT NULL,
  "phone" TEXT,
  "address" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "users" (
  "id" TEXT NOT NULL,
  "company_id" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "password_hash" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "role" "Role" NOT NULL DEFAULT 'STAFF',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "users_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "users_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "users_email_key" ON "users"("email");
CREATE INDEX IF NOT EXISTS "users_company_id_idx" ON "users"("company_id");

CREATE TABLE IF NOT EXISTS "customers" (
  "id" TEXT NOT NULL,
  "company_id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "phone" TEXT,
  "email" TEXT,
  "total_spent" DECIMAL(12, 2) NOT NULL DEFAULT 0,
  "last_purchase_at" TIMESTAMP(3),
  "deleted_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "customers_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "customers_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "customers_company_id_idx" ON "customers"("company_id");
CREATE INDEX IF NOT EXISTS "customers_company_id_deleted_at_idx" ON "customers"("company_id", "deleted_at");

CREATE TABLE IF NOT EXISTS "products" (
  "id" TEXT NOT NULL,
  "company_id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "sku" TEXT,
  "category" TEXT DEFAULT 'Umum',
  "price" DECIMAL(12, 2) NOT NULL,
  "stock_quantity" INTEGER NOT NULL DEFAULT 0,
  "min_stock_level" INTEGER NOT NULL DEFAULT 10,
  "deleted_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "products_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "products_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "products_company_id_idx" ON "products"("company_id");
CREATE INDEX IF NOT EXISTS "products_company_id_deleted_at_idx" ON "products"("company_id", "deleted_at");

CREATE TABLE IF NOT EXISTS "sales" (
  "id" TEXT NOT NULL,
  "company_id" TEXT NOT NULL,
  "customer_id" TEXT,
  "amount" DECIMAL(12, 2) NOT NULL,
  "payment_method" "PaymentMethod" NOT NULL DEFAULT 'CASH',
  "paid_amount" DECIMAL(12, 2),
  "change_amount" DECIMAL(12, 2),
  "notes" TEXT,
  "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "sales_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "sales_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "sales_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "sales_company_id_idx" ON "sales"("company_id");
CREATE INDEX IF NOT EXISTS "sales_customer_id_idx" ON "sales"("customer_id");

CREATE TABLE IF NOT EXISTS "sale_items" (
  "id" TEXT NOT NULL,
  "sale_id" TEXT NOT NULL,
  "product_id" TEXT,
  "quantity" INTEGER NOT NULL,
  "price_at_sale" DECIMAL(12, 2) NOT NULL,
  CONSTRAINT "sale_items_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "sale_items_sale_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "sales"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "sale_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "sale_items_sale_id_idx" ON "sale_items"("sale_id");
CREATE INDEX IF NOT EXISTS "sale_items_product_id_idx" ON "sale_items"("product_id");

CREATE TABLE IF NOT EXISTS "insights" (
  "id" TEXT NOT NULL,
  "company_id" TEXT NOT NULL,
  "type" "InsightType" NOT NULL,
  "content" JSONB NOT NULL,
  "generated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "insights_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "insights_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "insights_company_id_idx" ON "insights"("company_id");
