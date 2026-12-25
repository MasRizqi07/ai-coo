import { z } from 'zod';
import {
  ActionExecutionStatus,
  BusinessType,
  ExpenseCategory,
  InventoryMovementType,
  Role,
} from '@ai-coo/shared-types';

const indonesianPhoneRegex = /^(08|628|\+628)[0-9]+$/;

const optionalPhoneField = z
  .string()
  .trim()
  .min(10, 'Nomor HP minimal 10 digit')
  .max(14, 'Nomor HP maksimal 14 digit')
  .regex(indonesianPhoneRegex, 'Format nomor HP Indonesia tidak valid (08 / 628)')
  .optional()
  .or(z.literal(''));

const optionalEmailField = z
  .string()
  .trim()
  .email('Format email tidak valid')
  .optional()
  .or(z.literal(''));

export const createCustomerSchema = z.object({
  name: z.string().trim().min(1, 'Nama pelanggan wajib diisi').max(100),
  phone: optionalPhoneField,
  email: optionalEmailField,
  address: z.string().trim().max(255).optional().or(z.literal('')),
});

export const updateCustomerSchema = z.object({
  name: z.string().trim().min(1, 'Nama pelanggan wajib diisi').max(100).optional(),
  phone: optionalPhoneField,
  email: optionalEmailField,
  address: z.string().trim().max(255).optional().or(z.literal('')),
});

export const createProductSchema = z.object({
  name: z.string().trim().min(1, 'Nama produk wajib diisi').max(100),
  sku: z.string().trim().max(50).optional().or(z.literal('')),
  barcode: z.string().trim().max(64).optional().or(z.literal('')),
  unit: z.string().trim().min(1).max(20).optional().default('pcs'),
  category: z.string().trim().max(50).optional().default('Umum'),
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
  name: z.string().trim().min(1, 'Nama produk wajib diisi').max(100).optional(),
  sku: z.string().trim().max(50).optional().or(z.literal('')),
  barcode: z.string().trim().max(64).optional().or(z.literal('')),
  unit: z.string().trim().min(1).max(20).optional(),
  category: z.string().trim().max(50).optional(),
  price: z.number().positive('Harga jual harus lebih besar dari 0').optional(),
  costPrice: z.number().min(0, 'Harga modal tidak boleh negatif').nullable().optional(),
  minStockLevel: z.number().int().min(1, 'Batas stok minimum minimal 1').optional(),
});

export const restockProductSchema = z.object({
  quantity: z.number().int().positive('Jumlah restock harus lebih besar dari 0'),
  unitCost: z.number().min(0, 'Harga modal tidak boleh negatif').optional(),
  notes: z.string().trim().max(255).optional(),
});

export const adjustStockSchema = z.object({
  newQuantity: z.number().int().min(0, 'Jumlah stok fisik tidak boleh negatif'),
  type: z.enum([InventoryMovementType.ADJUSTMENT, InventoryMovementType.STOCK_OPNAME]),
  notes: z.string().trim().min(3, 'Alasan penyesuaian minimal 3 karakter').max(255),
});

const flexibleDueDateSchema = z
  .string()
  .refine(
    (val) => !Number.isNaN(Date.parse(val)),
    'Format tanggal jatuh tempo tidak valid (gunakan YYYY-MM-DD atau ISO datetime)',
  )
  .optional()
  .nullable();

export const createSaleSchema = z
  .object({
    customerId: z.string().uuid().optional().nullable(),
    paymentMethod: z.enum(['CASH', 'QRIS', 'TRANSFER', 'KASBON']).default('CASH'),
    paidAmount: z.number().min(0).optional(),
    changeAmount: z.number().min(0).optional(),
    discountAmount: z.number().min(0, 'Diskon tidak boleh negatif').optional().default(0),
    dueDate: flexibleDueDateSchema,
    notes: z.string().trim().max(255).optional(),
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
  reason: z.string().trim().min(3, 'Alasan pembatalan minimal 3 karakter').max(255),
});

export const settleKasbonSchema = z.object({
  amount: z.number().positive('Nominal pembayaran kasbon harus lebih dari 0'),
  paymentMethod: z.enum(['CASH', 'QRIS', 'TRANSFER']).default('CASH'),
  notes: z.string().trim().max(255).optional(),
});

export const openShiftSchema = z.object({
  openingFloat: z.number().min(0, 'Modal awal laci tidak boleh negatif'),
  notes: z.string().trim().max(255).optional(),
});

export const closeShiftSchema = z.object({
  actualCash: z.number().min(0, 'Jumlah uang fisik tidak boleh negatif'),
  notes: z.string().trim().max(255).optional(),
});

export const createExpenseSchema = z.object({
  category: z.nativeEnum(ExpenseCategory).default(ExpenseCategory.OPERASIONAL),
  amount: z.number().positive('Nominal pengeluaran harus lebih besar dari 0'),
  paymentMethod: z.enum(['CASH', 'QRIS', 'TRANSFER']).default('CASH'),
  description: z.string().trim().min(2, 'Keterangan pengeluaran wajib diisi').max(255),
  occurredAt: flexibleDueDateSchema,
});

export const createTeamMemberSchema = z.object({
  name: z.string().trim().min(2, 'Nama anggota tim minimal 2 karakter').max(100),
  email: z.string().trim().toLowerCase().email('Format email tidak valid'),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter').max(128),
  role: z.nativeEnum(Role).optional().default(Role.STAFF),
});

export const updateTeamMemberSchema = z.object({
  name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(100).optional(),
  role: z.nativeEnum(Role).optional(),
  isActive: z.boolean().optional(),
});

export const resetTeamPasswordSchema = z.object({
  newPassword: z.string().min(8, 'Kata sandi baru minimal 8 karakter').max(128),
});

export const updateInsightActionStatusSchema = z.object({
  status: z.nativeEnum(ActionExecutionStatus),
  notes: z.string().trim().max(255).optional(),
});

export const updateCompanySchema = z.object({
  name: z.string().trim().min(1, 'Nama usaha wajib diisi').max(100).optional(),
  businessType: z.nativeEnum(BusinessType).optional(),
  phone: z.string().trim().max(20).optional().or(z.literal('')),
  address: z.string().trim().max(255).optional().or(z.literal('')),
  receiptFooter: z.string().trim().max(200).optional().or(z.literal('')),
  taxRatePct: z.number().min(0, 'Pajak minimal 0%').max(30, 'Pajak maksimal 30%').optional(),
  defaultLowStockLevel: z.number().int().min(1).max(1000).optional(),
  defaultKasbonLimit: z.number().min(0).nullable().optional(),
});
