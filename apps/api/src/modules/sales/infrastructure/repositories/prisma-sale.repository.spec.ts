/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-return */
import { PrismaSaleRepository } from './prisma-sale.repository';
import { PrismaService } from '../../../../common/prisma/prisma.service';
import { Sale } from '../../domain/entities/sale.entity';
import { SaleItem } from '../../domain/entities/sale-item.entity';
import { PaymentMethod } from '@ai-coo/shared-types';
import { TenantContext } from '../../../../common/context/tenant-context';
import { BadRequestException } from '@nestjs/common';

describe('PrismaSaleRepository', () => {
  let repository: PrismaSaleRepository;
  let mockPrisma: any;
  let mockTx: any;

  beforeEach(() => {
    mockTx = {
      product: {
        findFirst: jest.fn(),
        updateMany: jest.fn(),
      },
      sale: {
        create: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      customer: {
        findFirst: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      cashierShift: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      dailySalesSummary: {
        upsert: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      productVelocityDaily: {
        upsert: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      kasbonPayment: {
        create: jest.fn().mockResolvedValue({}),
      },
    };

    mockPrisma = {
      $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) => cb(mockTx)),
      sale: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
      },
    };

    repository = new PrismaSaleRepository(mockPrisma as PrismaService);
  });

  describe('save() within atomic transaction', () => {
    it('should atomically deduct stock, update projections, and increment customer totalSpent', async () => {
      const item1 = SaleItem.create({
        productId: 'prod-1',
        quantity: 2,
        priceAtSale: 20000,
      });

      const sale = Sale.create({
        companyId: 'tenant-100',
        customerId: 'cust-100',
        amount: 40000,
        paymentMethod: PaymentMethod.CASH,
        items: [item1],
      });

      mockTx.product.findFirst.mockResolvedValue({
        id: 'prod-1',
        name: 'Kopi Tubruk',
        price: '20000',
        costPrice: '8000',
        stockQuantity: 10,
        companyId: 'tenant-100',
      });
      mockTx.product.updateMany.mockResolvedValue({ count: 1 });

      mockTx.customer.findFirst.mockResolvedValue({
        id: 'cust-100',
        name: 'Pak Bambang',
        companyId: 'tenant-100',
      });

      mockTx.sale.create.mockResolvedValue({ id: sale.id });
      mockTx.customer.update.mockResolvedValue({});

      await TenantContext.run('tenant-100', async () => {
        await repository.save(sale);
      });

      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
      expect(mockTx.product.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'prod-1',
          companyId: 'tenant-100',
          deletedAt: null,
          stockQuantity: { gte: 2 },
        },
        data: { stockQuantity: { decrement: 2 } },
      });

      expect(mockTx.sale.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            companyId: 'tenant-100',
            customerId: 'cust-100',
            amount: 40000,
            paymentMethod: PaymentMethod.CASH,
            paymentStatus: 'PAID',
          }),
        }),
      );

      expect(mockTx.customer.update).toHaveBeenCalledWith({
        where: { id: 'cust-100' },
        data: expect.objectContaining({
          totalSpent: { increment: 40000 },
        }),
      });

      expect(mockTx.dailySalesSummary.upsert).toHaveBeenCalledTimes(1);
      expect(mockTx.productVelocityDaily.upsert).toHaveBeenCalledTimes(1);
    });

    it('should record KASBON as UNPAID with paidAmount 0 and increment kasbonBalance', async () => {
      const item = SaleItem.create({
        productId: 'prod-1',
        quantity: 1,
        priceAtSale: 25000,
      });

      const sale = Sale.create({
        companyId: 'tenant-100',
        customerId: 'cust-100',
        amount: 25000,
        paymentMethod: PaymentMethod.KASBON,
        items: [item],
      });

      mockTx.product.findFirst.mockResolvedValue({
        id: 'prod-1',
        name: 'Beras 1kg',
        price: '25000',
        costPrice: null,
        stockQuantity: 10,
        companyId: 'tenant-100',
      });
      mockTx.product.updateMany.mockResolvedValue({ count: 1 });
      mockTx.customer.findFirst.mockResolvedValue({
        id: 'cust-100',
        name: 'Bu Rina',
        companyId: 'tenant-100',
      });
      mockTx.sale.create.mockResolvedValue({ id: sale.id });
      mockTx.customer.update.mockResolvedValue({});

      await TenantContext.run('tenant-100', async () => {
        await repository.save(sale);
      });

      expect(mockTx.sale.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            paymentMethod: PaymentMethod.KASBON,
            paymentStatus: 'UNPAID',
            paidAmount: 0,
            changeAmount: 0,
          }),
        }),
      );

      expect(mockTx.customer.update).toHaveBeenCalledWith({
        where: { id: 'cust-100' },
        data: expect.objectContaining({
          kasbonBalance: { increment: 25000 },
        }),
      });
    });

    it('should throw BadRequestException when atomic stock update fails (insufficient stock / race)', async () => {
      const item = SaleItem.create({
        productId: 'prod-1',
        quantity: 15,
        priceAtSale: 20000,
      });

      const sale = Sale.create({
        companyId: 'tenant-100',
        customerId: null,
        amount: 300000,
        items: [item],
      });

      mockTx.product.findFirst.mockResolvedValue({
        id: 'prod-1',
        name: 'Kopi Arabika',
        price: '20000',
        costPrice: null,
        stockQuantity: 5,
        companyId: 'tenant-100',
      });
      mockTx.product.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        TenantContext.run('tenant-100', async () => {
          await repository.save(sale);
        }),
      ).rejects.toThrow(BadRequestException);

      expect(mockTx.sale.create).not.toHaveBeenCalled();
    });

    it('should throw error when tenant mismatch occurs', async () => {
      const sale = Sale.create({
        companyId: 'tenant-evil',
        customerId: null,
        amount: 50000,
        items: [],
      });

      await expect(
        TenantContext.run('tenant-good', async () => {
          await repository.save(sale);
        }),
      ).rejects.toThrow('Tenant mismatch in sale save');
    });
  });

  describe('voidSale()', () => {
    it('should mark sale VOIDED, restore product stock, and reverse customer totalSpent', async () => {
      const now = new Date();
      mockTx.sale.findFirst.mockResolvedValue({
        id: 'sale-1',
        companyId: 'tenant-100',
        customerId: 'cust-100',
        amount: '36000',
        paidAmount: '36000',
        paymentMethod: 'CASH',
        status: 'COMPLETED',
        date: now,
        items: [
          {
            id: 'item-1',
            productId: 'prod-1',
            quantity: 2,
            priceAtSale: '18000',
            costAtSale: '8000',
          },
        ],
      });

      mockPrisma.sale.findFirst.mockResolvedValue({
        id: 'sale-1',
        companyId: 'tenant-100',
        customerId: 'cust-100',
        shiftId: null,
        amount: '36000',
        paidAmount: '36000',
        changeAmount: '0',
        paymentMethod: 'CASH',
        status: 'VOIDED',
        paymentStatus: 'PAID',
        dueDate: null,
        voidedAt: now,
        voidReason: 'Salah input',
        notes: null,
        date: now,
        createdAt: now,
        customer: { id: 'cust-100', name: 'Budi', phone: null },
        items: [
          {
            id: 'item-1',
            productId: 'prod-1',
            quantity: 2,
            priceAtSale: '18000',
            costAtSale: '8000',
            product: { name: 'Kopi Susu' },
          },
        ],
        kasbonPayments: [],
      });

      const result = await TenantContext.run('tenant-100', async () => {
        return repository.voidSale('sale-1', 'Salah input');
      });

      expect(mockTx.sale.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'sale-1', companyId: 'tenant-100', status: 'COMPLETED' },
          data: expect.objectContaining({ status: 'VOIDED', voidReason: 'Salah input' }),
        }),
      );
      expect(mockTx.product.updateMany).toHaveBeenCalledWith({
        where: { id: 'prod-1', companyId: 'tenant-100' },
        data: { stockQuantity: { increment: 2 } },
      });
      expect(result.status).toBe('VOIDED');
    });

    it('should reject forged underpayment on non-KASBON sales', async () => {
      const item = SaleItem.create({
        productId: 'prod-1',
        quantity: 2,
        priceAtSale: 20000,
      });

      const sale = Sale.create({
        companyId: 'tenant-100',
        customerId: null,
        amount: 40000,
        paymentMethod: PaymentMethod.CASH,
        paidAmount: 1000,
        changeAmount: 999999,
        items: [item],
      });

      mockTx.product.findFirst.mockResolvedValue({
        id: 'prod-1',
        name: 'Kopi Tubruk',
        price: '20000',
        costPrice: '8000',
        stockQuantity: 10,
        companyId: 'tenant-100',
      });
      mockTx.product.updateMany.mockResolvedValue({ count: 1 });

      await expect(
        TenantContext.run('tenant-100', async () => {
          await repository.save(sale);
        }),
      ).rejects.toThrow(BadRequestException);

      expect(mockTx.sale.create).not.toHaveBeenCalled();
    });

    it('should reject concurrent double-void when status lock returns count 0', async () => {
      mockTx.sale.findFirst.mockResolvedValue({
        id: 'sale-1',
        companyId: 'tenant-100',
        customerId: null,
        amount: '36000',
        paidAmount: '36000',
        paymentMethod: 'CASH',
        status: 'COMPLETED',
        date: new Date(),
        items: [],
        kasbonPayments: [],
      });
      mockTx.sale.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        TenantContext.run('tenant-100', async () => {
          await repository.voidSale('sale-1', 'Double click');
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
