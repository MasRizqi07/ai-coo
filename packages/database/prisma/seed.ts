import { PrismaClient, BusinessType, Role, PaymentMethod, ExpenseCategory } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const email = 'owner@warkopnusantara.id';
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.warn(`Seed skipped: ${email} already exists.`);
    return;
  }

  const passwordHash = await bcrypt.hash('Password123!', 10);

  const company = await prisma.company.create({
    data: {
      name: 'Warkop Nusantara',
      businessType: BusinessType.WARKOP,
      phone: '6281234567890',
      address: 'Jl. Dharmawangsa No. 18, Surabaya',
      receiptFooter: 'Terima kasih telah mampir di Warkop Nusantara.',
      defaultLowStockLevel: 10,
      onboardingCompletedAt: new Date(),
    },
  });

  const owner = await prisma.user.create({
    data: {
      companyId: company.id,
      name: 'Budi Santoso',
      email,
      passwordHash,
      role: Role.OWNER,
      isActive: true,
    },
  });

  await prisma.user.create({
    data: {
      companyId: company.id,
      name: 'Sari Kasir',
      email: 'kasir@warkopnusantara.id',
      passwordHash,
      role: Role.STAFF,
      isActive: true,
    },
  });

  const products = await Promise.all([
    prisma.product.create({
      data: {
        companyId: company.id,
        name: 'Kopi Susu Gula Aren',
        sku: 'KOP-001',
        unit: 'cup',
        category: 'Minuman',
        price: 18000,
        costPrice: 8500,
        stockQuantity: 45,
        minStockLevel: 15,
      },
    }),
    prisma.product.create({
      data: {
        companyId: company.id,
        name: 'Es Teh Tarik',
        sku: 'MIN-002',
        unit: 'cup',
        category: 'Minuman',
        price: 12000,
        costPrice: 5000,
        stockQuantity: 4,
        minStockLevel: 10,
      },
    }),
    prisma.product.create({
      data: {
        companyId: company.id,
        name: 'Roti Bakar Coklat Keju',
        sku: 'MAK-001',
        unit: 'porsi',
        category: 'Makanan',
        price: 16000,
        costPrice: 7500,
        stockQuantity: 22,
        minStockLevel: 10,
      },
    }),
  ]);

  const customer = await prisma.customer.create({
    data: {
      companyId: company.id,
      name: 'Hendra Wijaya',
      phone: '6281333444555',
      totalSpent: 540000,
      kasbonBalance: 0,
      lastPurchaseAt: new Date(),
    },
  });

  await prisma.expense.create({
    data: {
      companyId: company.id,
      recordedByUserId: owner.id,
      category: ExpenseCategory.BAHAN_BAKU,
      amount: 125000,
      paymentMethod: PaymentMethod.CASH,
      description: 'Belanja susu UHT dan es kristal harian',
      businessDateWib: new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10),
    },
  });

  console.warn(
    `Seeded Warkop Nusantara (${products.length} products, customer ${customer.name}). Login: ${email} / Password123!`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
