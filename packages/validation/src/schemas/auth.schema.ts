import { z } from 'zod';
import { BusinessType } from '@ai-coo/shared-types';

export const registerSchema = z.object({
  companyName: z.string().trim().min(1, 'Nama toko wajib diisi').max(100),
  businessType: z.nativeEnum(BusinessType, {
    errorMap: () => ({ message: 'Kategori usaha tidak valid' }),
  }),
  userName: z.string().trim().min(1, 'Nama pemilik wajib diisi').max(100),
  email: z.string().trim().toLowerCase().email('Format email tidak valid'),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter').max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Format email tidak valid'),
  password: z.string().min(1, 'Kata sandi wajib diisi'),
});
