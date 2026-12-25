const {
  PrismaClient,
  BusinessType,
  Role,
  PaymentMethod,
  ExpenseCategory,
  InventoryMovementType,
  SaleStatus,
  PaymentStatus,
} = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

function getTodayWib() {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

async function main() {
  const email = 'owner@warkopnusantara.id';
  const existing = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.auth_mode', 'lookup', true)`;
    return tx.user.findUnique({ where: { email } });
  });

  if (existing) {
    console.warn(`Seed skipped: ${email} already exists.`);
    return;
  }

  const passwordHash = await bcrypt.hash('Password123!', 10);
  const todayWib = getTodayWib();

  const seeded = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.auth_mode', 'register', true)`;

    const company = await tx.company.create({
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

    await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${company.id}, true)`;

    const owner = await tx.user.create({
      data: {
        companyId: company.id,
        name: 'Budi Santoso',
        email,
        passwordHash,
        role: Role.OWNER,
        isActive: true,
      },
    });

    const staff = await tx.user.create({
      data: {
        companyId: company.id,
        name: 'Sari Kasir',
        email: 'kasir@warkopnusantara.id',
        passwordHash,
        role: Role.STAFF,
        isActive: true,
      },
    });

    const kopi = await tx.product.create({
      data: {
        companyId: company.id,
        name: 'Kopi Susu Gula Aren',
        sku: 'KOP-001',
        barcode: '899100100001',
        unit: 'cup',
        category: 'Minuman',
        price: 18000,
        costPrice: 8500,
        stockQuantity: 45,
        minStockLevel: 15,
      },
    });

    const teh = await tx.product.create({
      data: {
        companyId: company.id,
        name: 'Es Teh Tarik',
        sku: 'MIN-002',
        barcode: '899100100002',
        unit: 'cup',
        category: 'Minuman',
        price: 12000,
        costPrice: 5000,
        stockQuantity: 4,
        minStockLevel: 10,
      },
    });

    const roti = await tx.product.create({
      data: {
        companyId: company.id,
        name: 'Roti Bakar Coklat Keju',
        sku: 'MAK-001',
        barcode: '899100100003',
        unit: 'porsi',
        category: 'Makanan',
        price: 16000,
        costPrice: 7500,
        stockQuantity: 22,
        minStockLevel: 10,
      },
    });

    const mie = await tx.product.create({
      data: {
        companyId: company.id,
        name: 'Mi Goreng Telur Spesial',
        sku: 'MAK-002',
        barcode: '899100100004',
        unit: 'porsi',
        category: 'Makanan',
        price: 15000,
        costPrice: 7000,
        stockQuantity: 30,
        minStockLevel: 10,
      },
    });

    const hendra = await tx.customer.create({
      data: {
        companyId: company.id,
        name: 'Hendra Wijaya',
        phone: '6281333444555',
        address: 'Jl. Airlangga No. 5, Surabaya',
        totalSpent: 2150000,
        kasbonBalance: 0,
        lastPurchaseAt: new Date(),
      },
    });

    const siti = await tx.customer.create({
      data: {
        companyId: company.id,
        name: 'Ibu Siti Aminah',
        phone: '6281222333444',
        address: 'Jl. Gubeng Kertajaya No. 12',
        totalSpent: 640000,
        kasbonBalance: 48000,
        lastPurchaseAt: new Date(),
      },
    });

    const shift = await tx.cashierShift.create({
      data: {
        companyId: company.id,
        userId: owner.id,
        openingFloat: 300000,
        notes: 'Shift Pagi Demo',
        status: 'OPEN',
      },
    });

    const cashSale = await tx.sale.create({
      data: {
        companyId: company.id,
        customerId: hendra.id,
        shiftId: shift.id,
        cashierId: owner.id,
        receiptNumber: `INV-${todayWib.replace(/-/g, '')}-0001`,
        subtotalAmount: 52000,
        discountAmount: 0,
        taxAmount: 0,
        amount: 52000,
        paymentMethod: PaymentMethod.CASH,
        status: SaleStatus.COMPLETED,
        paymentStatus: PaymentStatus.PAID,
        paidAmount: 100000,
        changeAmount: 48000,
        items: {
          create: [
            { productId: kopi.id, quantity: 2, priceAtSale: 18000, costAtSale: 8500 },
            { productId: roti.id, quantity: 1, priceAtSale: 16000, costAtSale: 7500 },
          ],
        },
      },
    });

    await tx.sale.create({
      data: {
        companyId: company.id,
        customerId: siti.id,
        shiftId: shift.id,
        cashierId: staff.id,
        receiptNumber: `INV-${todayWib.replace(/-/g, '')}-0002`,
        subtotalAmount: 48000,
        discountAmount: 0,
        taxAmount: 0,
        amount: 48000,
        paymentMethod: PaymentMethod.KASBON,
        status: SaleStatus.COMPLETED,
        paymentStatus: PaymentStatus.UNPAID,
        paidAmount: 0,
        changeAmount: 0,
        dueDate: new Date(Date.now() - 24 * 60 * 60 * 1000),
        notes: 'Kasbon konsumsi rapat RT',
        items: {
          create: [
            { productId: kopi.id, quantity: 2, priceAtSale: 18000, costAtSale: 8500 },
            { productId: teh.id, quantity: 1, priceAtSale: 12000, costAtSale: 5000 },
          ],
        },
      },
    });

    await tx.inventoryMovement.create({
      data: {
        companyId: company.id,
        productId: kopi.id,
        type: InventoryMovementType.SALE,
        quantityDelta: -2,
        stockBefore: 47,
        stockAfter: 45,
        referenceId: cashSale.id,
        actorUserId: owner.id,
        notes: 'Penjualan POS awal',
      },
    });

    await tx.expense.create({
      data: {
        companyId: company.id,
        shiftId: shift.id,
        recordedByUserId: owner.id,
        category: ExpenseCategory.BAHAN_BAKU,
        amount: 65000,
        paymentMethod: PaymentMethod.CASH,
        description: 'Belanja susu UHT dan es kristal harian',
        businessDateWib: todayWib,
      },
    });

    await tx.dailySalesSummary.create({
      data: {
        companyId: company.id,
        businessDateWib: todayWib,
        grossRevenue: 100000,
        netRevenue: 100000,
        grossCost: 43000,
        cashTotal: 52000,
        kasbonTotal: 48000,
        txCount: 2,
      },
    });

    await tx.dailyCashflowSummary.create({
      data: {
        companyId: company.id,
        businessDateWib: todayWib,
        cashIn: 52000,
        kasbonIssued: 48000,
        expenseCashOut: 65000,
        netCashflow: -13000,
        netProfitEstimate: -8000,
      },
    });

    await tx.productVelocityDaily.createMany({
      data: [
        {
          companyId: company.id,
          productId: kopi.id,
          businessDateWib: todayWib,
          unitsSold: 3,
          revenue: 54000,
          costTotal: 25500,
        },
        {
          companyId: company.id,
          productId: teh.id,
          businessDateWib: todayWib,
          unitsSold: 2,
          revenue: 24000,
          costTotal: 10000,
        },
        {
          companyId: company.id,
          productId: roti.id,
          businessDateWib: todayWib,
          unitsSold: 1,
          revenue: 16000,
          costTotal: 7500,
        },
      ],
    });

    return { productsCount: 4, customerName: hendra.name, extraProduct: mie.name };
  });

  console.warn(
    `Seeded Warkop Nusantara (${seeded.productsCount} products including ${seeded.extraProduct}, customer ${seeded.customerName}). OWNER: ${email} / Password123! | STAFF: kasir@warkopnusantara.id / Password123!`,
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
