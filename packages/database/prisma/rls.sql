-- AI COO: Canonical Row Level Security (RLS) Policies (All 16 Tenant-Scoped Tables)
-- Idempotent script kept in exact parity with Prisma schema and migrations.

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'customers',
    'products',
    'sales',
    'insights',
    'cashier_shifts',
    'kasbon_payments',
    'daily_sales_summaries',
    'product_velocity_daily',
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

-- Users policy: tenant-isolated by default; allows narrow transaction-local auth_mode during login/register
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "users" FORCE ROW LEVEL SECURITY;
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

-- Sale items policy: inherits tenant isolation through parent sales row
ALTER TABLE "sale_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sale_items" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation_sale_items" ON "sale_items";
CREATE POLICY "tenant_isolation_sale_items" ON "sale_items"
  AS PERMISSIVE FOR ALL TO PUBLIC
  USING (
    EXISTS (
      SELECT 1 FROM "sales"
      WHERE "sales".id = "sale_items".sale_id
        AND "sales".company_id = current_setting('app.current_tenant_id', true)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM "sales"
      WHERE "sales".id = "sale_items".sale_id
        AND "sales".company_id = current_setting('app.current_tenant_id', true)
    )
  );
