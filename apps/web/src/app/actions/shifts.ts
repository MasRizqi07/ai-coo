'use server';

import { revalidatePath } from 'next/cache';
import { fetchApi } from '../../lib/api';
import { getToken } from './auth';
import { CashierShift } from '@ai-coo/shared-types';

export async function getCurrentShiftAction(): Promise<{
  success: boolean;
  shift: CashierShift | null;
  error?: string;
}> {
  try {
    const token = await getToken();
    if (!token) throw new Error('Sesi berakhir, silakan login ulang.');

    const shift = await fetchApi<CashierShift | null>('/shifts/current', { token });
    return { success: true, shift };
  } catch (error: unknown) {
    return {
      success: false,
      shift: null,
      error: error instanceof Error ? error.message : 'Gagal memuat status shift kasir.',
    };
  }
}

export async function openShiftAction(openingFloat: number, notes?: string) {
  try {
    const token = await getToken();
    if (!token) throw new Error('Sesi berakhir, silakan login ulang.');

    const shift = await fetchApi<CashierShift>('/shifts/open', {
      method: 'POST',
      body: JSON.stringify({ openingFloat, notes }),
      token,
    });

    revalidatePath('/sales');
    revalidatePath('/shifts');
    revalidatePath('/dashboard');
    return { success: true, shift };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Gagal membuka shift kasir.',
    };
  }
}

export async function closeShiftAction(actualCash: number, notes?: string) {
  try {
    const token = await getToken();
    if (!token) throw new Error('Sesi berakhir, silakan login ulang.');

    const shift = await fetchApi<CashierShift>('/shifts/close', {
      method: 'POST',
      body: JSON.stringify({ actualCash, notes }),
      token,
    });

    revalidatePath('/sales');
    revalidatePath('/shifts');
    revalidatePath('/dashboard');
    return { success: true, shift };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Gagal menutup shift kasir.',
    };
  }
}
