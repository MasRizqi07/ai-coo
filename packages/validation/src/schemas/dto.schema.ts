import { z } from 'zod';
import { BusinessType } from '@ai-coo/shared-types';

const indonesianPhoneRegex = /^(08|628|\+628)[0-9]+$/;

export const createCustomerSchema = z.object({
  name: z.string().min(1, 'Nama pelanggan wajib diisi').max(100),
  phone: z
    .string()
    .min(10, 'Nomor HP minimal 10 digit')
    .max(15, 'Nomor HP maksimal 15 digit')
    .regex(indonesianPhoneRegex, 'Format nomor HP Indonesia tidak valid (08 / 628)')
    .optional(),
  email: z.string().email('Format email tidak valid').optional(),
  address: z.string().max(255).optional(),
});

export const updateCustomerSchema = z.object({
  name: z.string().min(1, 'Nama pelanggan wajib diisi').max(100).optional(),
  phone: z
    .string()
    .min(10, 'Nomor HP minimal 10 digit')
    .max(15, 'Nomor HP maksimal 15 digit')
    .regex(indonesianPhoneRegex, 'Format nomor HP Indonesia tidak valid (08 / 628)')
    .optional()
    .or(z.literal('')),
  email: z.string().email('Format email tidak valid').optional().or(z.literal('')),
  address: z.string().max(255).optional().or(z.literal('')),
});

export const createProductSchema = z.object({
  name: z.string().min(1, 'Nama produk wajib diisi').max(100),
  sku: z.string().max(50).optional(),
  category: z.string().max(50).optional().default('Umum'),
  price: z.number().positive('Harga jual harus lebih besar dari 0'),
  costPrice: z.number().min(0, 'Harga modal tidak boleh negatif').optional(),
  stockQuantity: z.number().int().min(0, 'Stok awal tidak boleh negatif'),
  minStockLevel: z
    .number()
    .int()
    .min(1, 'Batas stok minimum minimal 1')
    .optional()
    .default(10),
});

export const updateProductSchema = z.object({
  name: z.string().min(1, 'Nama produk wajib diisi').max(100).optional(),
  sku: z.string().max(50).optional().or(z.literal('')),
  category: z.string().max(50).optional(),
  price: z.number().positive('Harga jual harus lebih besar dari 0').optional(),
  costPrice: z.number().min(0, 'Harga modal tidak boleh negatif').nullable().optional(),
  minStockLevel: z.number().int().min(1, 'Batas stok minimum minimal 1').optional(),
});

export const restockProductSchema = z.object({
  quantity: z.number().int().positive('Jumlah restock harus lebih besar dari 0'),
});

export const createSaleSchema = z
  .object({
    customerId: z.string().uuid().optional().nullable(),
    paymentMethod: z.enum(['CASH', 'QRIS', 'TRANSFER', 'KASBON']).default('CASH'),
    paidAmount: z.number().min(0).optional(),
    changeAmount: z.number().min(0).optional(),
    dueDate: z.string().datetime().optional(),
    notes: z.string().max(255).optional(),
    items: z
      .array(
        z.object({
          productId: z.string().uuid('ID produk tidak valid'),
          quantity: z.number().int().positive('Kuantitas harus lebih besar dari 0'),
        }),
      )
      .min(1, 'Minimal 1 item harus dipilih'),
  })
  .refine((data) => data.paymentMethod !== 'KASBON' || Boolean(data.customerId), {
    message: 'Transaksi Kasbon wajib memilih pelanggan terdaftar di CRM',
    path: ['customerId'],
  });

export const voidSaleSchema = z.object({
  reason: z.string().min(3, 'Alasan pembatalan minimal 3 karakter').max(255),
});

export const settleKasbonSchema = z.object({
  amount: z.number().positive('Nominal pembayaran kasbon harus lebih dari 0'),
  paymentMethod: z.enum(['CASH', 'QRIS', 'TRANSFER']).default('CASH'),
  notes: z.string().max(255).optional(),
});

export const openShiftSchema = z.object({
  openingFloat: z.number().min(0, 'Modal awal laci tidak boleh negatif'),
  notes: z.string().max(255).optional(),
});

export const closeShiftSchema = z.object({
  actualCash: z.number().min(0, 'Jumlah uang fisik tidak boleh negatif'),
  notes: z.string().max(255).optional(),
});

export const updateCompanySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  businessType: z.nativeEnum(BusinessType).optional(),
  phone: z.string().max(20).optional(),
  address: z.string().max(255).optional(),
});
