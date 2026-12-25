import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '../src/common/prisma/prisma.module';
import { PrismaService } from '../src/common/prisma/prisma.service';

/**
 * TENANT ISOLATION TESTS (REAL POSTGRESQL RLS WITH NON-SUPERUSER ROLE)
 *
 * Verifies PostgreSQL Row-Level Security (RLS) policies under a genuine
 * NOSUPERUSER NOBYPASSRLS role (`aicoo_rls_tester`) inside transaction-local
 * `withTenantTransaction` scopes.
 */
describe('Tenant Isolation (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const createdCompanyIds: string[] = [];

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          envFilePath: ['.env', '../../.env'],
        }),
        PrismaModule,
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = app.get<PrismaService>(PrismaService);

    // Ensure a dedicated NOSUPERUSER NOBYPASSRLS role exists for authentic RLS enforcement.
    await prisma.$executeRawUnsafe(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'aicoo_rls_tester') THEN
          CREATE ROLE aicoo_rls_tester NOLOGIN NOSUPERUSER NOBYPASSRLS;
        END IF;
      END $$;
    `);
    await prisma.$executeRawUnsafe(`GRANT USAGE ON SCHEMA public TO aicoo_rls_tester;`);
    await prisma.$executeRawUnsafe(
      `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO aicoo_rls_tester;`,
    );
  });

  afterAll(async () => {
    if (createdCompanyIds.length > 0) {
      await prisma.company.deleteMany({
        where: { id: { in: createdCompanyIds } },
      });
    }
    await app.close();
  });

  it('should only return customers, products, and sales belonging to the current tenant under RLS', async () => {
    const companyA = await prisma.company.create({
      data: { name: 'RLS Tenant A', businessType: 'WARKOP' },
    });
    const companyB = await prisma.company.create({
      data: { name: 'RLS Tenant B', businessType: 'RETAIL' },
    });
    createdCompanyIds.push(companyA.id, companyB.id);

    await prisma.withTenantTransaction(companyA.id, async (tx) => {
      await tx.$executeRawUnsafe(`SET LOCAL ROLE aicoo_rls_tester`);
      const custA = await tx.customer.create({
        data: { name: 'Customer A', companyId: companyA.id },
      });
      const prodA = await tx.product.create({
        data: { name: 'Product A', price: 1000, companyId: companyA.id },
      });
      await tx.sale.create({
        data: {
          companyId: companyA.id,
          customerId: custA.id,
          amount: 1000,
          items: { create: [{ productId: prodA.id, quantity: 1, priceAtSale: 1000 }] },
        },
      });
    });

    await prisma.withTenantTransaction(companyB.id, async (tx) => {
      await tx.$executeRawUnsafe(`SET LOCAL ROLE aicoo_rls_tester`);
      const custB = await tx.customer.create({
        data: { name: 'Customer B', companyId: companyB.id },
      });
      const prodB = await tx.product.create({
        data: { name: 'Product B', price: 2000, companyId: companyB.id },
      });
      await tx.sale.create({
        data: {
          companyId: companyB.id,
          customerId: custB.id,
          amount: 2000,
          items: { create: [{ productId: prodB.id, quantity: 1, priceAtSale: 2000 }] },
        },
      });
    });

    const resultA = await prisma.withTenantTransaction(companyA.id, async (tx) => {
      await tx.$executeRawUnsafe(`SET LOCAL ROLE aicoo_rls_tester`);
      const [customers, products, sales] = await Promise.all([
        tx.customer.findMany(),
        tx.product.findMany(),
        tx.sale.findMany(),
      ]);
      return { customers, products, sales };
    });

    expect(resultA.customers).toHaveLength(1);
    expect(resultA.customers[0].name).toBe('Customer A');
    expect(resultA.products).toHaveLength(1);
    expect(resultA.products[0].name).toBe('Product A');
    expect(resultA.sales).toHaveLength(1);
    expect(Number(resultA.sales[0].amount)).toBe(1000);
  });

  it("should block writing to another tenant's data (RLS Policy Check Violation)", async () => {
    const companyA = await prisma.company.create({
      data: { name: 'RLS Tenant A2', businessType: 'WARKOP' },
    });
    const companyB = await prisma.company.create({
      data: { name: 'RLS Tenant B2', businessType: 'RETAIL' },
    });
    createdCompanyIds.push(companyA.id, companyB.id);

    await expect(
      prisma.withTenantTransaction(companyA.id, async (tx) => {
        await tx.$executeRawUnsafe(`SET LOCAL ROLE aicoo_rls_tester`);
        await tx.customer.create({
          data: { name: 'Cheater Customer', companyId: companyB.id },
        });
      }),
    ).rejects.toThrow();

    await expect(
      prisma.withTenantTransaction(companyA.id, async (tx) => {
        await tx.$executeRawUnsafe(`SET LOCAL ROLE aicoo_rls_tester`);
        await tx.product.create({
          data: { name: 'Cheater Product', price: 5000, companyId: companyB.id },
        });
      }),
    ).rejects.toThrow();
  });

  it("should prevent updating another tenant's data (RLS Policy Check)", async () => {
    const companyA = await prisma.company.create({
      data: { name: 'RLS Tenant A3', businessType: 'WARKOP' },
    });
    const companyB = await prisma.company.create({
      data: { name: 'RLS Tenant B3', businessType: 'RETAIL' },
    });
    createdCompanyIds.push(companyA.id, companyB.id);

    const custB = await prisma.withTenantTransaction(companyB.id, async (tx) => {
      await tx.$executeRawUnsafe(`SET LOCAL ROLE aicoo_rls_tester`);
      return tx.customer.create({
        data: { name: 'Customer B3', companyId: companyB.id },
      });
    });

    const updateResult = await prisma.withTenantTransaction(companyA.id, async (tx) => {
      await tx.$executeRawUnsafe(`SET LOCAL ROLE aicoo_rls_tester`);
      return tx.customer.updateMany({
        where: { id: custB.id },
        data: { name: 'Hacked name' },
      });
    });
    expect(updateResult.count).toBe(0);

    await expect(
      prisma.withTenantTransaction(companyA.id, async (tx) => {
        await tx.$executeRawUnsafe(`SET LOCAL ROLE aicoo_rls_tester`);
        await tx.customer.update({
          where: { id: custB.id },
          data: { name: 'Hacked name 2' },
        });
      }),
    ).rejects.toThrow();
  });
});
