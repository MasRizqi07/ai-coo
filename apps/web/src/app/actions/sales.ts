'use server';

import { revalidatePath } from 'next/cache';
import { fetchApi } from '../../lib/api';
import { getToken } from './auth';
import { PaymentMethod, Sale } from '@ai-coo/shared-types';

export async function createSaleAction(
  formData: FormData,
  items: { productId: string; quantity: number }[],
) {
  try {
    const token = await getToken();
    if (!token) throw new Error('Sesi berakhir, silakan login ulang.');

    const customerId = (formData.get('customerId') as string)?.trim() || undefined;
    const paymentMethod = (formData.get('paymentMethod') as string) || 'CASH';
    const rawPaid = formData.get('paidAmount') as string | null;
    const rawDiscount = formData.get('discountAmount') as string | null;
    const paidAmount = rawPaid && rawPaid.trim() !== '' ? Number(rawPaid) : undefined;
    const discountAmount =
      rawDiscount && rawDiscount.trim() !== '' ? Math.max(0, Number(rawDiscount)) : 0;
    const dueDateRaw = (formData.get('dueDate') as string)?.trim();
    const notes = (formData.get('notes') as string)?.trim() || undefined;

    const dto = {
      customerId,
      paymentMethod,
      paidAmount: paymentMethod === 'KASBON' ? 0 : paidAmount,
      discountAmount: Number.isFinite(discountAmount) ? discountAmount : 0,
      dueDate:
        paymentMethod === 'KASBON' && dueDateRaw
          ? new Date(`${dueDateRaw}T23:59:59+07:00`).toISOString()
          : undefined,
      notes,
      items,
    };

    const sale = await fetchApi<Sale>('/sales', {
      method: 'POST',
      body: JSON.stringify(dto),
      token,
    });

    revalidatePath('/sales');
    revalidatePath('/sales/history');
    revalidatePath('/shifts');
    revalidatePath('/products');
    revalidatePath('/customers');
    revalidatePath('/dashboard');
    return { success: true, sale };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Gagal memproses transaksi penjualan.',
    };
  }
}

export async function voidSaleAction(saleId: string, reason: string) {
  try {
    const token = await getToken();
    if (!token) throw new Error('Sesi berakhir, silakan login ulang.');

    const sale = await fetchApi<Sale>(`/sales/${saleId}/void`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
      token,
    });

    revalidatePath('/sales');
    revalidatePath('/sales/history');
    revalidatePath('/shifts');
    revalidatePath('/products');
    revalidatePath('/customers');
    revalidatePath('/dashboard');
    return { success: true, sale };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Gagal membatalkan transaksi.',
    };
  }
}

export async function settleKasbonAction(
  saleId: string,
  amount: number,
  paymentMethod: PaymentMethod = PaymentMethod.CASH,
  notes?: string,
) {
  try {
    const token = await getToken();
    if (!token) throw new Error('Sesi berakhir, silakan login ulang.');

    const sale = await fetchApi<Sale>(`/sales/${saleId}/settle-kasbon`, {
      method: 'POST',
      body: JSON.stringify({ amount, paymentMethod, notes }),
      token,
    });

    revalidatePath('/sales/history');
    revalidatePath('/shifts');
    revalidatePath('/customers');
    revalidatePath('/dashboard');
    return { success: true, sale };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Gagal mencatat pelunasan kasbon.',
    };
  }
}
